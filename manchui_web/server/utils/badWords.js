/**
 * 댓글에 받지 않는 말. 심한 욕설과 음란한 말만 두고, 다른 말의 일부로 자주 나오는 것은 넣지 않는다.
 * ("다시 발을", "시발점" 처럼 멀쩡한 말이 걸리면 안 된다)
 */
const BAD_WORDS = [
  /씨발|씨팔|씨바[알ㄹ]|(?<![가-힣])시발(?![점역])/,
  /병신|븅신/,
  /개새끼|개색끼|개쉐끼/,
  /좆|씹새|씹년|씹할|썅년|썅놈/,
  /느금마|니애미|니미럴|엠창/,
  /창녀|창년|걸레년/,
  /섹스|야동/,
  /\b(?:fuck\w*|motherfuck\w*|bitch(?:es)?|cunts?|nigg(?:er|a)s?|faggots?)\b/i,
];

const hasBadWords = (text) => BAD_WORDS.some((word) => word.test(text));

module.exports = { hasBadWords };
