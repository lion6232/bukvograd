import fs from 'node:fs';
import nspell from 'nspell';
import ruDictionary from 'dictionary-ru';
import ukDictionary from 'dictionary-uk';

const html = fs.readFileSync('index.html', 'utf8');
const matchBank = html.match(/const WORD_BANK=\{([\s\S]*?)\n\};/);
if (!matchBank) throw new Error('WORD_BANK whitelist was not found');
const bank = {};
const languages = process.env.AUDIT_LANG ? [process.env.AUDIT_LANG] : ['ru', 'uk'];
for (const lang of languages) {
  const match = matchBank[1].match(new RegExp('(?:^|\\n)' + lang + ':("(?:\\\\.|[^"\\\\])*")\\.split\\(" "\\)'));
  if (!match) throw new Error('Missing ' + lang + ' whitelist');
  bank[lang] = JSON.parse(match[1]).split(' ');
}
const spell = {ru: nspell(ruDictionary), uk: nspell(ukDictionary)};
const seedMatch = html.match(/const LEVEL_SEEDS=(\{[\s\S]*?\n\};)/);
if (!seedMatch) throw new Error('LEVEL_SEEDS was not found');
const seeds = (new Function('return (' + seedMatch[1].slice(0, -1) + ')'))();
const alphabets = {ru: /^[А-ЯЁ]+$/u, uk: /^[А-ЯІЇЄҐ]+$/u};
const requiredGuards = [
  '&&(WORD_BANK[lang]||[]).includes(value)',
  'filter(word=>isPlayableDictionaryWord(lang,word))',
  'playableWordBank(lang).filter(w=>w.length<=9)',
  'BONUS_BANK[lang]||(BONUS_BANK[lang]=playableWordBank(lang))'
];
for (const guard of requiredGuards) {
  if (!html.includes(guard)) throw new Error('Generation path is missing the whitelist guard: ' + guard);
}
const forbidden = {
  ru: new Set(['РОМА', 'СОЛ', 'ПОБЕРМЕТ', 'ПОБЕРМЁТ']),
  uk: new Set(['ЛУЖА', 'ОКРАС', 'СТАРОЖ', 'СМОЛОСКИП'])
};
const blocklistMatch = html.match(/const WORD_BLOCKLIST=(\{[\s\S]*?\n\};)/);
if (!blocklistMatch) throw new Error('WORD_BLOCKLIST was not found');
const blocklist = new Function('return (' + blocklistMatch[1].slice(0, -1) + ')')();
let failures = 0;
for (const lang of languages) {
  const words = bank[lang];
  for (const level of seeds[lang]) for (const word of level) if (!words.includes(word)) {
    console.error(lang + ': level seed is not in approved whitelist: ' + word);
    failures++;
  }
  if (words.length < 100) {
    console.error(lang + ': whitelist unexpectedly small (' + words.length + ')');
    failures++;
  }
  if (new Set(words).size !== words.length) {
    console.error(lang + ': duplicate words in whitelist');
    failures++;
  }
  for (const word of words) {
    if (word.length < 3 || word.length > 9 || !alphabets[lang].test(word) || /[ЬЪ]/u.test(word)) {
      console.error(lang + ': invalid word shape: ' + word);
      failures++;
      continue;
    }
    if (blocklist[lang]?.has(word)) {
      console.error(lang + ': word is present in WORD_BLOCKLIST: ' + word);
      failures++;
    }
    if (forbidden[lang].has(word)) {
      console.error(lang + ': forbidden word: ' + word);
      failures++;
    }
    const lower = word.toLocaleLowerCase(lang === 'uk' ? 'uk-UA' : 'ru-RU');
    const normalized = lang === 'ru' ? lower.replace(/ё/g, 'е') : lower;
    const yoVariant = lang === 'ru' ? normalized.replace(/е/g, 'ё') : normalized;
    if (!spell[lang].correct(normalized) && !spell[lang].correct(yoVariant)) {
      console.error(lang + ': Hunspell rejected: ' + word);
      failures++;
    }
  }
  console.log(lang + ': ' + words.length + ' approved words passed Hunspell and structure checks');
}
if (failures) process.exit(1);
console.log('Dictionary whitelist audit passed.');
