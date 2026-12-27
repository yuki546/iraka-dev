export default {
  extends: ["@commitlint/config-conventional"],
  rules: {
    // 日本語件名の先頭に固有名詞・略語（Biome, Next.js, PR, CI 等）が来ても弾かれないよう無効化
    "subject-case": [0],
    // 日本語件名末尾の句点を禁止
    "subject-full-stop": [2, "never", "。"],
  },
};
