import * as cheerio from "cheerio";
import hljs from "highlight.js";

export const formatRichText = (html: string): string => {
  const $ = cheerio.load(html);

  $("pre code").each((_, element) => {
    const code = $(element).text();
    const highlighted = hljs.highlightAuto(code).value;
    $(element).html(highlighted);
    $(element).addClass("hljs");
  });

  return $.html();
};
