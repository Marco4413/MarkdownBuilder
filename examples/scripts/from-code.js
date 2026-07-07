// @ts-check
import { MarkdownBuilder } from "../../MarkdownBuilder.js";

/** @param {Element} $input */
export default function($input) {
    // @script-start
    const logoUrl = "https://github.com/Marco4413/Pulsar/blob/master/logo.png?raw=true";

    const features = [
        "Native Bindings",
        "Debugger",
        "LSP",
    ];

    const code = [
        '*(*println! val).',
        '*(main args):    ',
        '  "Hello, World!"',
        '    (*println!)  ',
        '  .              ',
    ].join("\n");

    const builder = new MarkdownBuilder();
    return builder
        .WriteImage("Pulsar Logo", logoUrl)
        .WriteHeadingL(2, "About")
        .WriteParagraph(self =>
            self.WriteRaw("You can try **Pulsar** ")
                .WriteLink("here", "https://marco4413.github.io/pulsarjs/")
                .WriteText("."))
        .WriteHeadingL(2, "Features")
        .WriteListK("UL", self => {
            for (const feature of features) {
                self.WriteListItem(self =>
                    self.WriteItalic(feature));
            }
            return self;
        })
        .WriteHeadingL(2, "Example")
        .WriteCodeBlock(code, "pulsar")
        .Build();
    // @script-end
}
