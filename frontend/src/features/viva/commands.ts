export type Command = 'skip' | 'repeat';

const POLITE = '(?:(?:um|uh|hmm|oh|no|sorry|okay|ok|please|well|so|actually|honestly|to be honest|sir|madam|maam) )*';
const IT = '(?:this|that|it|the answer|this one|that one|this question|that question|this topic|that topic)';
const GIVE_UP = '(?:'
  + `i (?:really |honestly |just |actually )?(?:dont|do not|didnt|cant|cannot|can not) (?:really |actually )?(?:know|remember|recall)(?: (?:anything|much))?(?: (?:about |of )?${IT})?`
  + `|(?:(?:im|i am) )?not (?:really |so |very |too )?sure(?: (?:about|of) ${IT})?`
  + `|(?:i have |ive got |ive )?no (?:idea|clue)(?: (?:about|of) ${IT})?`
  + `|(?:lets |can we |i want to )?(?:skip|pass)(?: (?:${IT}|the question))?`
  + '|(?:lets )?(?:next(?: question)?|move on)'
  + ')';
// People often say it twice: "I don't know, let's skip."
const SKIP = new RegExp(`^${POLITE}${GIVE_UP}(?: ${POLITE}${GIVE_UP})*(?: please| sorry| sir| madam| maam)*$`);
const REPEAT = new RegExp(
  `^${POLITE}(?:(?:can|could|would|will) you )?(?:please )?(?:repeat|say)(?: (?:that|it|the question|this question|your question))?(?: again| once more| one more time)?(?: please| sir| madam| maam)?$`
  + `|^${POLITE}(?:pardon|come again|what was the question|i didnt (?:hear|catch|get)(?: (?:that|it|the question|you))?)$`,
);

/** Things people say to an examiner that are not answers. */
export function commandIn(speech: string): Command | null {
  const words = speech.toLowerCase().replace(/['’]/g, '').replace(/[^a-z ]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (SKIP.test(words)) return 'skip';
  if (REPEAT.test(words)) return 'repeat';
  return null;
}
