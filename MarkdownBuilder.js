/* MIT Copyright (c) 2026 [Marco4413](https://github.com/Marco4413) */
/// <reference path="./MarkdownBuilder.d.ts"/>
// @ts-check

/**
 * @typedef {object} ImageStyle
 * @property {number} [width]
 * @property {number} [height]
 * @property {string} [style]
 */

/**
 * @typedef {object} MarkdownOptions
 * @property {URL|string} [baseUrl]
 * @property {($img: HTMLImageElement) => ImageStyle} [getImageStyle]
 * @property {boolean} [enableLogging] defaults to true. currently controls logging for unhandled elements
 */

/**
 * @typedef {(self: MarkdownBuilder) => MarkdownBuilder} Writer
 * @typedef {Writer|Node|string} Writeable
 */

/**
 * @template {Element} T
 * @typedef {(self: MarkdownBuilder, $element: T) => MarkdownBuilder} ElementWriter
 */

/**
 * @template {Element} T
 * @typedef {(writer: ElementWriter<T>) => ElementWriter<T>} ElementWriterOverride
 */

/** @type {ElementWriter<Element>} */
export const DefaultElementWriter = (self, $el) => self.WriteChildNodes($el);

/** @typedef {"OL"|"UL"} ListKind */

export class MarkdownBuilder {
    /** @type {Map<string, ElementWriter<HTMLElement>>} */
    #localHTMLWriters;
    /** @type {Map<string, ElementWriter<Element>>} */
    #localXMLWriters;

    /** @type {MarkdownOptions} */
    #options;

    /**
     * INVARIANT: `.length > 0`
     * @type {string[]}
     */
    #lines;

    /** @typedef {{ kind: ListKind, itemIndex: number, indent: number }} ListDefinition */

    /** @type {ListDefinition|null} */
    #list;

    #bold;
    #italic;

    /** @param {MarkdownOptions} [opt] taken by reference, may mutate (but shouldn't) */
    constructor(opt={}) {
        this.#localHTMLWriters = new Map();
        this.#localXMLWriters  = new Map();
        this.#options = opt;
        this.#lines = [""];
        this.#list  = null;
        this.#bold   = false;
        this.#italic = false;
    }

    get options() { return this.#options; }

    /** @param {Element} $el */
    WriteElement($el) {
        const tagName = $el.tagName;
        if ($el instanceof HTMLElement) {
            // @ts-ignore
            let writer = this.GetHTMLWriter(tagName);
            if (writer === DefaultElementWriter)
                writer = this.GetXMLWriter(tagName);

            if (writer === DefaultElementWriter && (this.#options.enableLogging ?? true)) {
                console.warn(`tag '${tagName}' is using the default element writer`);
            }

            writer(this, $el);
        } else {
            let writer = this.GetXMLWriter(tagName);

            if (writer === DefaultElementWriter && (this.#options.enableLogging ?? true)) {
                console.warn(`tag '${tagName}' is using the default element writer`);
            }

            writer(this, $el);
        }
        return this;
    }

    Build() {
        this.#TrimLastLine();
        return this.#lines.join("\n");
    }

    //----------------------------------------

    WriteHardLine()  { return this.#WriteNLines(2); }
    WriteSoftLine()  { return this.#WriteNLines(1); }
    WriteSeparator() { return this.WriteHardLine().WriteRaw("---").WriteHardLine(); }

    /** @param {string} text */
    WriteText(text) {
        const lastLine = this.#lines[this.#lines.length-1];
        text = text
            // normalize whitespaces
            .replaceAll(/\s+/g, " ")
            // escape special characters
            .replaceAll(/([\\`*_{}[\]()#+\-.!])/g, "\\$1");
        if (this.#IsEmptyText(lastLine) || /\s$/.test(lastLine))
            text = text.trimStart();

        if (this.#bold || this.#italic) {
            const startSpaces = /^(\s+).*/g.exec(text)?.at(1) ?? "";
            const endSpaces   = /.*(\s+)$/g.exec(text)?.at(1) ?? "";
            text = text.trim();
            if (text.length <= 0) return this.WriteRaw(startSpaces);

            let command = "";
            if (this.#bold)   command += "**";
            if (this.#italic) command += "*";

            return this
                .WriteRaw(startSpaces)
                .WriteRaw(command)
                .WriteRaw(text.trim())
                .WriteRaw(command)
                .WriteRaw(endSpaces);
        }

        return this.WriteRaw(text);
    }

    /** @param {string} text */
    WriteRaw(text) {
        const lines = text.split("\n");
        for (let i = 0; i < lines.length-1; ++i) {
            const line = lines[i];
            this.#ReindentLastLine();
            this.#lines[this.#lines.length-1] += line;
            this.#WriteLine();
        }
        this.#ReindentLastLine();
        this.#lines[this.#lines.length-1] += lines[lines.length-1];
        return this;
    }

    /** @param {Node} node */
    WriteNode(node) {
        const nodeName = node.nodeName;
        if (nodeName === "#comment") return this;
        if (nodeName === "#text") {
            this.WriteText(node.textContent ?? "");
        } else if (node instanceof Element) {
            this.WriteElement(node);
        } else {
            console.warn(`node '${nodeName}' not handled`);
        }
        return this;
    }

    /** @param {Node} node */
    WriteChildNodes(node) {
        for (const child of node.childNodes)
            this.WriteNode(child)
        return this;
    }

    /** @param {Writeable} content */
    Write(content) {
        if (typeof content === "function") {
            content(this);
            return this;
        } else if (typeof content === "string") {
            return this.WriteText(content);
        }

        return this.WriteChildNodes(content);
    }

    /**
     * @param {number} level
     * @param {Writeable} content
     */
    WriteHeadingL(level, content) {
        let heading = "#".repeat(Math.max(0, level));
        if (heading.length >= 0) heading += " ";
        return this
            .WriteHardLine()
            .WriteRaw(heading)
            .Write(content)
            .WriteHardLine();
    }

    /** @param {Writeable} content */
    WriteParagraph(content) {
        return this
            .WriteHardLine()
            .Write(content)
            .WriteHardLine();
    }

    /** @param {Writeable} content */
    WriteBold(content) {
        const ownsBold = !this.#bold;
        if (ownsBold) this.#bold = true;
        this.Write(content);
        if (ownsBold) this.#bold = false;
        return this;
    }

    /** @param {Writeable} content */
    WriteItalic(content) {
        const ownsItalic = !this.#italic;
        if (ownsItalic) this.#italic = true;
        this.Write(content);
        if (ownsItalic) this.#italic = false;
        return this;
    }

    /**
     * @param {Writeable} content
     * @param {URL|string|null} [url]
     */
    WriteLink(content, url) {
        const href = url != null ? this.ResolveUrl(url) : "";
        return this.WriteRaw("[").Write(content).WriteRaw(`](${href})`);
    }

    /**
     * @param {string} alt
     * @param {URL|string|null} [src]
     * @param {ImageStyle} [style]
     */
    WriteImage(alt, src=null, style={}) {
        const href = src != null ? this.ResolveUrl(src) : "";

        if ((style.width ?? style.height ?? style.style) != null) {
            this.WriteRaw(`<img src="${href}" alt="${alt}"`);
            if (style.width  != null) this.WriteRaw(` width="${style.width}px"`);
            if (style.height != null) this.WriteRaw(` height="${style.height}px"`);
            if (style.style  != null) this.WriteRaw(` style="${style.style}"`);
            return this.WriteRaw(">");
        }

        return this.WriteRaw("![").WriteText(alt).WriteRaw(`](${href})`);
    }

    /**
     * @param {ListKind} kind
     * @param {Writeable} content
     */
    WriteListK(kind, content) {
        this.WriteHardLine();

        const prevList = this.#list;
        const indent = prevList?.indent ?? 0;
        this.#list = { kind, itemIndex: 1, indent };

        this.Write(content)

        this.#list = prevList;

        this.WriteHardLine();
        return this;
    }

    /** @param {Writeable} content */
    WriteListItem(content) {
        const list = this.#list;
        if (list == null) {
            return this
                .Write(content)
                .WriteSoftLine();
        }

        const point = list.kind === "OL" ? `${list.itemIndex}. ` : "- ";
        this.WriteRaw(point);
        list.indent += point.length;
        this.Write(content);
        list.indent -= point.length;
        this.WriteSoftLine();
        ++list.itemIndex;
        return this;
    }

    /**
     * @param {Node|string} content
     * @param {string} [languageId]
     */
    WriteCodeBlock(content, languageId="") {
        const text = typeof content === "string" ? content : ExtractRawText(content);
        const backticks = this.#ComputeSafeBackticks(text, 3);
        return this
            .WriteHardLine()
            .WriteRaw(backticks)
            .WriteRaw(languageId)
            .WriteSoftLine()
            .WriteRaw(text)
            .WriteSoftLine()
            .WriteRaw(backticks)
            .WriteHardLine();
    }

    /** @param {Node|string} content */
    WriteCode(content) {
        let command = "";
        if (this.#bold)   command += "**";
        if (this.#italic) command += "*";

        let text = typeof content === "string" ? content : ExtractRawText(content);
        if (text.startsWith("`")) text = " " + text;
        if (text.endsWith("`"))   text = text + " ";
        text = text.replaceAll(/\n/g, " ");

        const backticks = this.#ComputeSafeBackticks(text, 1);
        return this
            .WriteRaw(command)
            .WriteRaw(backticks)
            .WriteRaw(text)
            .WriteRaw(backticks)
            .WriteRaw(command)
    }

    //----------------------------------------

    TrimTrailingWhitespaces() {
        for (let i = 0; i < this.#lines.length; ++i) {
            this.#lines[i] = this.#lines[i].trimEnd();
        }
    }

    /** @param {URL|string} href */
    ResolveUrl(href) {
        const baseUrl = this.#options.baseUrl ?? location.href;
        return new URL(href, baseUrl).href;
    }

    //----------------------------------------

    /**
     * @param {string} text
     * @param {number} min
     */
    #ComputeSafeBackticks(text, min) {
        let maxBacktickSeq = 0;
        for (const match of text.matchAll(/`+/g)) {
            maxBacktickSeq = Math.max(match[0].length, maxBacktickSeq);
        }

        const backticks = "`".repeat(Math.max(min, maxBacktickSeq+1));
        return backticks;
    }

    /** @param {number} n */
    #WriteNLines(n) {
        let linesCount = 0;
        for (let i = this.#lines.length-1; i >= 0; --i) {
            if (linesCount >= n) break;
            if (this.#IsEmptyText(this.#lines[i])) ++linesCount;
            else break;
        }
        for (let i = linesCount; i < n; ++i) {
            this.#WriteLine();
        }
        return this;
    }

    #WriteLine() {
        this.#TrimLastLine();
        this.#lines.push("");
        return this;
    }

    #TrimLastLine() {
        const lastIndex = this.#lines.length-1;
        this.#lines[lastIndex] = this.#lines[lastIndex].trimEnd();
    }

    #ReindentLastLine() {
        const lastIndex = this.#lines.length-1;
        if (this.#IsEmptyText(this.#lines[lastIndex])) {
            this.#lines[lastIndex] = " ".repeat(this.#list?.indent ?? 0);
        }
    }

    /** @param {string} text */
    #IsEmptyText(text) {
        return text.trimEnd().length <= 0;
    }

    //----------------------------------------

    /**
     * @template {keyof HTMLElementTagNameMap} K
     * @param {K} tagName
     * @param {ElementWriterOverride<HTMLElementTagNameMap[K]>} override
     */
    OverrideHTMLWriter(tagName, override) {
        const writer = this.GetHTMLWriter(tagName);
        this.#localHTMLWriters.set(
                tagName.toUpperCase(),
                /** @type {ElementWriter<HTMLElement>} */
                (override(writer)));
        return this;
    }

    /**
     * @template {keyof HTMLElementTagNameMap} K
     * @param {K} tagName
     * @param {ElementWriter<HTMLElementTagNameMap[K]>} writer
     */
    SetHTMLWriter(tagName, writer) {
        this.#localHTMLWriters.set(
                tagName.toUpperCase(),
                /** @type {ElementWriter<HTMLElement>} */
                (writer));
        return this;
    }

    /**
     * @template {keyof HTMLElementTagNameMap} K
     * @param {K} tagName
     * @returns {ElementWriter<HTMLElementTagNameMap[K]>}
     */
    GetHTMLWriter(tagName) {
        return this.#localHTMLWriters.get(tagName.toUpperCase()) ?? MarkdownBuilder.GetHTMLWriter(tagName);
    }

    //----------------------------------------

    /**
     * @param {string} tagName
     * @param {ElementWriterOverride<Element>} override
     */
    OverrideXMLWriter(tagName, override) {
        const writer = this.GetXMLWriter(tagName);
        this.#localXMLWriters.set(tagName, override(writer));
        return this;
    }

    /**
     * @param {string} tagName
     * @param {ElementWriter<Element>} writer
     */
    SetXMLWriter(tagName, writer) {
        this.#localXMLWriters.set(tagName, writer);
        return this;
    }

    /**
     * @param {string} tagName
     * @returns {ElementWriter<Element>}
     */
    GetXMLWriter(tagName) {
        return this.#localXMLWriters.get(tagName) ?? DefaultElementWriter;
    }

    //----------------------------------------

    /** @type {Map<string, ElementWriter<HTMLElement>>} */
    static #globalHTMLWriters = new Map();

    /**
     * @template {keyof HTMLElementTagNameMap} K
     * @param {K} tagName
     * @param {ElementWriter<HTMLElementTagNameMap[K]>} writer
     */
    static RegisterHTMLWriter(tagName, writer) {
        if (MarkdownBuilder.GetHTMLWriter(tagName) !== DefaultElementWriter) {
            const message = `overwriting existing '${tagName}' global HTML writer, use builder.OverrideElementWriter() instead`;
            console.warn(message);
            console.trace(message);
        }
        MarkdownBuilder.#globalHTMLWriters.set(
                tagName.toUpperCase(),
                /** @type {ElementWriter<HTMLElement>} */
                (writer));
        return MarkdownBuilder;
    }

    /**
     * @template {keyof HTMLElementTagNameMap} K
     * @param {K} tagName
     * @returns {ElementWriter<HTMLElementTagNameMap[K]>}
     */
    static GetHTMLWriter(tagName) {
        return MarkdownBuilder.#globalHTMLWriters.get(tagName.toUpperCase()) ?? DefaultElementWriter;
    }
}

/** @param {Node} node */
export function ExtractRawText(node) {
    let text = "";
    const nodes = [node];
    while (nodes.length > 0) {
        node = /** @type {Node} */ (nodes.pop());
        const nodeName = node.nodeName;
        if (nodeName === "#comment") continue;
        if (nodeName === "#text") {
            text += node.textContent ?? "";
        } else if (nodeName === "BR") {
            text += "\n";
        } else if (nodeName.startsWith("#")) {
            console.warn(`node '${node.nodeName}' not handled`);
        } else {
            for (let i = node.childNodes.length-1; i >= 0; --i) {
                nodes.push(node.childNodes.item(i));
            }
        }
    }
    return text;
};

MarkdownBuilder
    .RegisterHTMLWriter("hr",     (self, $el) => self.WriteSeparator())
    .RegisterHTMLWriter("h1",     (self, $el) => self.WriteHeadingL(1, $el))
    .RegisterHTMLWriter("h2",     (self, $el) => self.WriteHeadingL(2, $el))
    .RegisterHTMLWriter("h3",     (self, $el) => self.WriteHeadingL(3, $el))
    .RegisterHTMLWriter("h4",     (self, $el) => self.WriteHeadingL(4, $el))
    .RegisterHTMLWriter("body",   (self, $el) => self.WriteParagraph($el))
    .RegisterHTMLWriter("p",      (self, $el) => self.WriteParagraph($el))
    .RegisterHTMLWriter("pre",    (self, $el) => self.WriteCodeBlock($el))
    .RegisterHTMLWriter("ul",     (self, $el) => self.WriteListK("UL", $el))
    .RegisterHTMLWriter("ol",     (self, $el) => self.WriteListK("OL", $el))
    .RegisterHTMLWriter("span",   (self, $el) => self.WriteChildNodes($el))
    .RegisterHTMLWriter("label",  (self, $el) => self.WriteChildNodes($el))
    .RegisterHTMLWriter("code",   (self, $el) => self.WriteCode($el))
    .RegisterHTMLWriter("var",    (self, $el) => self.WriteItalic($el))
    .RegisterHTMLWriter("kbd",    (self, $el) => self.WriteChildNodes($el))
    .RegisterHTMLWriter("samp",   (self, $el) => self.WriteChildNodes($el))
    .RegisterHTMLWriter("li",     (self, $el) => self.WriteListItem($el))
    .RegisterHTMLWriter("b",      (self, $el) => self.WriteBold($el))
    .RegisterHTMLWriter("i",      (self, $el) => self.WriteItalic($el))
    .RegisterHTMLWriter("br",     (self, $el) => self.WriteHardLine())
    .RegisterHTMLWriter("script", (self, $el) => self)
    .RegisterHTMLWriter("canvas", (self, $el) => self)
    .RegisterHTMLWriter("a",      (self, $el) => self.WriteLink($el, $el.getAttribute("href")))
    .RegisterHTMLWriter("div",    (self, $el) => self.WriteParagraph($el))
    .RegisterHTMLWriter("img",    (self, $el) => {
        const alt = $el.getAttribute("alt") ?? "";
        const src = $el.getAttribute("src");

        /** @type {ImageStyle} */
        const style = {};

        if (self.options.getImageStyle != null) {
            const imageStyle = self.options.getImageStyle($el);
            if (imageStyle.width  !== undefined) style.width  = imageStyle.width;
            if (imageStyle.height !== undefined) style.height = imageStyle.height;
            if (imageStyle.style  !== undefined) style.style  = imageStyle.style;
        }

        if (style.height == null && style.width != null) {
            const aspectRatio = $el.naturalWidth > 0 ? $el.naturalHeight / $el.naturalWidth : 0;
            style.height = aspectRatio * style.width;
        } else if (style.width == null && style.height != null) {
            const aspectRatio = $el.naturalHeight > 0 ? $el.naturalWidth / $el.naturalHeight : 0;
            style.width = aspectRatio * style.height;
        }

        return self.WriteImage(alt, src, style);
    });
