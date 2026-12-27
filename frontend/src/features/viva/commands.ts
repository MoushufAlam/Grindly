export type Command = 'skip' | 'repeat';

const POLITE = '(?:(?:um|uh|sorry|okay|ok|please|well|sir|madam|maam) )*';
const SKIP = new RegExp(
  `^${POLITE}(?:i (?:really |honestly |just )?(?:dont|do not) know(?: (?:this|that|it|the answer|this one|about this|about it))?`
  + `|(?:i have )?no idea|(?:lets |can we |i want to )?(?:skip|pass)(?: (?:it|this|that|this one|this question|the question))?`
  + `|next(?: question)?|move on)(?: please| sir| madam| maam)?$`,
);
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
