// @ts-check
import { MarkdownBuilder } from "../../MarkdownBuilder.js";

/** @param {Element} $input */
export default function($input) {
    // @script-start
    const builder = new MarkdownBuilder();
    builder
        .OverrideElementWriter("var", writer =>
            ((self, $el) => self.WriteBold((self) => writer(self, $el))))
        .SetElementWriter("password",
            (self, $el) => self.WriteText("*".repeat($el.innerText.length)));
    return builder.Write($input).Build();
    // @script-end
}
