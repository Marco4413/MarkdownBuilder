/* MIT Copyright (c) 2026 [Marco4413](https://github.com/Marco4413) */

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
 */

/**
 * @template {Element} T
 * @typedef {(builder: MarkdownBuilder, $element: T) => MarkdownBuilder} ElementWriter
 */

export class MarkdownBuilder {
    /** @type {MarkdownOptions} */
    #options;

    /**
     * INVARIANT: `.length > 0`
     * @type {string[]}
     */
    #lines;

    /** @typedef {"OL"|"UL"} ListKind */
    /** @typedef {{ kind: ListKind, itemIndex: number }} ListDefinition */

    /** @type {ListDefinition[]} */
    #lists;

    #bold;
    #italic;

    /** @param {MarkdownOptions} opt taken by reference, may mutate (but shouldn't) */
    constructor(opt={}) {
        this.#options = opt;
        this.#lines = [""];
        this.#lists = [];
        this.#bold   = false;
        this.#italic = false;
    }

    get options() { return this.#options; }

    /** @param {HTMLElement} $el */
    WriteElement($el) {
        const tagName = $el.tagName.toUpperCase();
        const elementWriter = MarkdownBuilder.GetElementWriter(tagName);
        if (elementWriter != null) {
            elementWriter(this, $el);
        } else {
            console.warn(`tag '${tagName}' not handled`);
            this.WriteChildNodes($el);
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
        if (lastLine.length <= 0 || /\s$/.test(lastLine))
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
            this.#lines[this.#lines.length-1] += line;
            this.WriteSoftLine();
        }
        this.#lines[this.#lines.length-1] += lines[lines.length-1];
        return this;
    }

    /** @param {Element} $el */
    WriteChildNodes($el) {
        for (const $child of $el.childNodes) {
            const nodeName = $child.nodeName.toUpperCase();
            if (nodeName === "#COMMENT") continue;
            if ($child.tagName == null) {
                if (nodeName !== "#TEXT")
                    console.warn(`node '${nodeName}' not handled`);
                this.WriteText($child.textContent);
            } else {
                this.WriteElement($child);
            }
        }
        return this;
    }

    /** @param {Element|string} elementOrText */
    WriteChildNodesOrText(elementOrText) {
        if (typeof elementOrText === "string")
            return this.WriteText(elementOrText);
        return this.WriteChildNodes(elementOrText);
    }

    /**
     * @param {number} level
     * @param {Element|string} elementOrText
     */
    WriteHeadingL(level, elementOrText) {
        let heading = "#".repeat(Math.max(0, level));
        if (heading.length >= 0) heading += " ";
        return this
            .WriteHardLine()
            .WriteRaw(heading)
            .WriteChildNodesOrText(elementOrText)
            .WriteHardLine();
    }

    /** @param {Element|string} elementOrText */
    WriteParagraph(elementOrText) {
        return this
            .WriteHardLine()
            .WriteChildNodesOrText(elementOrText)
            .WriteHardLine();
    }

    /** @param {Element|string} elementOrText */
    WriteBold(elementOrText) {
        const ownsBold = !this.#bold;
        if (ownsBold) this.#bold = true;
        this.WriteChildNodesOrText(elementOrText);
        if (ownsBold) this.#bold = false;
        return this;
    }

    /** @param {Element|string} elementOrText */
    WriteItalic(elementOrText) {
        const ownsItalic = !this.#italic;
        if (ownsItalic) this.#italic = true;
        this.WriteChildNodesOrText(elementOrText);
        if (ownsItalic) this.#italic = false;
        return this;
    }

    /**
     * @param {Element|string} elementOrText
     * @param {URL|string|null} [url]
     */
    WriteLink(elementOrText, url) {
        const href = url != null ? this.ResolveUrl(url) : "";
        return this.WriteRaw("[").WriteChildNodesOrText(elementOrText).WriteRaw(`](${href})`);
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
            if (style.style  != null) this.WriteRaw(` style="${style.style}px"`);
            return this.WriteRaw(">");
        }

        return this.WriteRaw("![").WriteChildNodesOrText(alt).WriteRaw(`](${href})`);
    }

    /** @param {ListKind} kind */
    PushList(kind) {
        this.#lists.push({ kind, itemIndex: 1 })
        return this;
    }

    PopList() {
        this.#lists.pop();
        return this;
    }

    /** @param {Element|string} elementOrText */
    WriteListItem(elementOrText) {
        if (this.#lists.length <= 0) {
            return this
                .WriteChildNodesOrText(elementOrText)
                .WriteSoftLine();
        }

        const lastListIndex = this.#lists.length-1;
        const list = this.#lists[lastListIndex];

        const indent = "  ".repeat(lastListIndex);
        const point  = list.kind === "OL" ? `${list.itemIndex}. ` : "- ";
        ++list.itemIndex;

        return this
            .WriteRaw(`${indent}${point}`)
            .WriteChildNodesOrText(elementOrText)
            .WriteSoftLine();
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

    /** @param {number} n */
    #WriteNLines(n) {
        this.#TrimLastLine();

        let linesCount = 0;
        for (let i = this.#lines.length-1; i >= 0; --i) {
            if (linesCount >= n) break;
            if (this.#lines[i] === "") ++linesCount;
            else break;
        }
        for (let i = linesCount; i < n; ++i) {
            this.#lines.push("");
        }
        return this;
    }

    #TrimLastLine() {
        const lastIndex = this.#lines.length-1;
        this.#lines[lastIndex] = this.#lines[lastIndex].trimEnd();
    }

    //----------------------------------------

    /** @type {Map<string, ElementWriter<Element>>} */
    static #elementWriters = new Map();

    /**
     * @template {keyof HTMLElementTagNameMap} K
     * @param {K} tagName
     * @param {ElementWriter<HTMLElementTagNameMap[K]>} writer
     */
    static RegisterElementWriter(tagName, writer) {
        if (MarkdownBuilder.GetElementWriter(tagName) != null) {
            const message = `overwriting existing '${tagName}' writer`;
            console.warn(message);
            console.trace(message);
        }
        MarkdownBuilder.#elementWriters.set(tagName.toUpperCase(), writer);
        return MarkdownBuilder;
    }

    /**
     * @template {keyof HTMLElementTagNameMap} K
     * @param {K} tagName
     * @returns {ElementWriter<HTMLElementTagNameMap[K]>|null}
     */
    static GetElementWriter(tagName) {
        return MarkdownBuilder.#elementWriters.get(tagName.toUpperCase()) ?? null;
    }
}

MarkdownBuilder
    .RegisterElementWriter("hr",     (self, $el) => self.WriteSeparator())
    .RegisterElementWriter("ul",     (self, $el) => self.WriteSoftLine().PushList("UL").WriteChildNodes($el).PopList().WriteSoftLine())
    .RegisterElementWriter("ol",     (self, $el) => self.WriteSoftLine().PushList("OL").WriteChildNodes($el).PopList().WriteSoftLine())
    .RegisterElementWriter("h1",     (self, $el) => self.WriteHeadingL(1, $el))
    .RegisterElementWriter("h2",     (self, $el) => self.WriteHeadingL(2, $el))
    .RegisterElementWriter("h3",     (self, $el) => self.WriteHeadingL(3, $el))
    .RegisterElementWriter("h4",     (self, $el) => self.WriteHeadingL(4, $el))
    .RegisterElementWriter("body",   (self, $el) => self.WriteParagraph($el))
    .RegisterElementWriter("p",      (self, $el) => self.WriteParagraph($el))
    .RegisterElementWriter("span",   (self, $el) => self.WriteChildNodes($el))
    .RegisterElementWriter("label",  (self, $el) => self.WriteChildNodes($el))
    .RegisterElementWriter("li",     (self, $el) => self.WriteListItem($el))
    .RegisterElementWriter("b",      (self, $el) => self.WriteBold($el))
    .RegisterElementWriter("i",      (self, $el) => self.WriteItalic($el))
    .RegisterElementWriter("br",     (self, $el) => self.WriteHardLine())
    .RegisterElementWriter("input",  (self, $el) => self)
    .RegisterElementWriter("script", (self, $el) => self)
    .RegisterElementWriter("canvas", (self, $el) => self)
    .RegisterElementWriter("a",      (self, $el) => self.WriteLink($el, $el.getAttribute("href")))
    .RegisterElementWriter("div",    (self, $el) => {
        if ($el.hasAttribute("vr")) return self.WriteRaw("|");
        return self.WriteParagraph($el);
    })
    .RegisterElementWriter("img",    (self, $el) => {
        const alt = $el.getAttribute("alt") ?? "";
        const src = $el.getAttribute("src");

        /** @type {ImageStyle} */
        const style = {
            width: 192,
            style: "",
        };

        if (self.options.getImageStyle != null) {
            const imageStyle = self.options.getImageStyle($el);
            for (const styleKey of Object.keys(imageStyle)) {
                if (imageStyle[styleKey] !== undefined) {
                    style[styleKey] = imageStyle[styleKey];
                }
            }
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
