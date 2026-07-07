// @ts-check
import { MarkdownBuilder } from "../../MarkdownBuilder.js";

/** @param {Element} $input */
export default function($input) {
    // @script-start
    const builder = new MarkdownBuilder();
    return builder.Write($input).Build();
    // @script-end
}
