/* MIT Copyright (c) 2026 [Marco4413](https://github.com/Marco4413) */

export interface ImageStyle {
    width?: number;
    height?: number;
    style?: string;
}

export interface MarkdownOptions {
    baseUrl?: URL|string;
    getImageStyle?: ($img: HTMLImageElement) => ImageStyle;
    /** defaults to true. currently controls logging for unhandled elements */
    enableLogging?: boolean;
}

export type Writer = (self: MarkdownBuilder) => MarkdownBuilder;
export type Writeable = Writer|Node|string;

export type ElementWriter<T extends Element> = (self: MarkdownBuilder, $element: T) => MarkdownBuilder;
export type ElementWriterOverride<T extends Element> = (writer: ElementWriter<T>) => ElementWriter<T>;

export const DefaultElementWriter: ElementWriter<Element>;

export type ListKind = "OL"|"UL";

export class MarkdownBuilder {
    constructor(opt?: MarkdownOptions);
    get options(): MarkdownOptions;

    WriteElement($element: Element): this;
    Build(): string;

    //----------------------------------------

    WriteHardLine(): this;
    WriteSoftLine(): this;
    WriteSeparator(): this;

    WriteText(text: string): this;
    WriteRaw(text: string): this;

    WriteNode(node: Node): this;
    WriteChildNodes(node: Node): this;
    /** `Node` is dispatched to `this.WriteChildNodes(content)`.
        use `this.WriteNode(node)` to write both node and its children */
    Write(content: Writeable): this;

    WriteHeadingL(level: number, content: Writeable): this;
    WriteParagraph(content: Writeable): this;
    WriteBold(content: Writeable): this;
    WriteItalic(content: Writeable): this;
    WriteLink(content: Writeable, url?: URL|string|null): this;
    WriteImage(alt: string, src?: URL|string|null, style?: ImageStyle): this;
    WriteListK(kind: ListKind, content: Writeable): this;
    WriteListItem(content: Writeable): this;

    WriteCodeBlock(content: Node|string, languageId?: string): this;
    WriteCode(content: Node|string): this;

    //----------------------------------------

    TrimTrailingWhitespaces(): void;
    ResolveUrl(href: URL|string): string;

    //----------------------------------------

    OverrideHTMLWriter<K extends keyof HTMLElementTagNameMap>(tagName: K, override: ElementWriterOverride<HTMLElementTagNameMap[K]>): this;
    OverrideHTMLWriter(tagName: string, override: ElementWriterOverride<HTMLElement>): this;

    SetHTMLWriter<K extends keyof HTMLElementTagNameMap>(tagName: K, writer: ElementWriter<HTMLElementTagNameMap[K]>): this;
    SetHTMLWriter(tagName: string, writer: ElementWriter<HTMLElement>): this;

    GetHTMLWriter<K extends keyof HTMLElementTagNameMap>(tagName: K): ElementWriter<HTMLElementTagNameMap[K]>;
    GetHTMLWriter(tagName: string): ElementWriter<HTMLElement>;

    //----------------------------------------

    OverrideXMLWriter(tagName: string, override: ElementWriterOverride<Element>): this;
    SetXMLWriter(tagName: string, writer: ElementWriter<Element>): this;
    GetXMLWriter(tagName: string): ElementWriter<Element>;

    //----------------------------------------

    static RegisterHTMLWriter<K extends keyof HTMLElementTagNameMap>(tagName: K, writer: ElementWriter<HTMLElementTagNameMap[K]>): typeof MarkdownBuilder;
    static RegisterHTMLWriter(tagName: string, writer: ElementWriter<HTMLElement>): typeof MarkdownBuilder;

    static GetHTMLWriter<K extends keyof HTMLElementTagNameMap>(tagName: K): ElementWriter<HTMLElementTagNameMap[K]>;
    static GetHTMLWriter(tagName: string): ElementWriter<HTMLElement>;
}

/** traverses `node`, concatenates all text and handles `<br>` */
export function ExtractRawText(node: Node): string;
