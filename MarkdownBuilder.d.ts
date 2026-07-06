/* MIT Copyright (c) 2026 [Marco4413](https://github.com/Marco4413) */

export interface ImageStyle {
    width?: number;
    height?: number;
    style?: string;
}

export interface MarkdownOptions {
    baseUrl?: URL|string;
    getImageStyle?: ($img: HTMLImageElement) => ImageStyle;
}

export type Writer = (self: MarkdownBuilder) => MarkdownBuilder;
export type Writeable = Writer|Element|string;

export type ElementWriter<T extends Element> = (self: MarkdownBuilder, $element: T) => MarkdownBuilder;
export type ElementWriterOverride<T extends Element> = (writer: ElementWriter<T>) => ElementWriter<T>;

export const DefaultElementWriter: ElementWriter<Element>;

export type ListKind = "OL"|"UL";

export class MarkdownBuilder {
    constructor(opt?: MarkdownOptions);
    get options(): MarkdownOptions;

    WriteElement($element: HTMLElement): this;
    Build(): string;

    //----------------------------------------

    WriteHardLine(): this;
    WriteSoftLine(): this;
    WriteSeparator(): this;

    WriteText(text: string): this;
    WriteRaw(text: string): this;

    WriteChildNodes($element: Element): this;
    Write(content: Writeable): this;

    WriteHeadingL(level: number, content: Writeable): this;
    WriteParagraph(content: Writeable): this;
    WriteBold(content: Writeable): this;
    WriteItalic(content: Writeable): this;
    WriteLink(content: Writeable, url?: URL|string|null): this;
    WriteImage(alt: string, src?: URL|string|null, style?: ImageStyle): this;
    WriteListK(kind: ListKind, content: Writeable): this;
    WriteListItem(content: Writeable): this;

    WriteCodeBlock(text: string, languageId?: string): this;
    WriteCode(text: string): this;

    //----------------------------------------

    TrimTrailingWhitespaces(): void;
    ResolveUrl(href: URL|string): string;

    //----------------------------------------

    OverrideElementWriter<K extends keyof HTMLElementTagNameMap>(tagName: K, override: ElementWriterOverride<HTMLElementTagNameMap[K]>): this;
    OverrideElementWriter(tagName: string, override: ElementWriterOverride<Element>): this;

    SetElementWriter<K extends keyof HTMLElementTagNameMap>(tagName: K, writer: ElementWriter<HTMLElementTagNameMap[K]>): this;
    SetElementWriter(tagName: string, writer: ElementWriter<Element>): this;

    GetElementWriter<K extends keyof HTMLElementTagNameMap>(tagName: K): ElementWriter<HTMLElementTagNameMap[K]>;
    GetElementWriter(tagName: string): ElementWriter<Element>;

    //----------------------------------------

    static RegisterElementWriter<K extends keyof HTMLElementTagNameMap>(tagName: K, writer: ElementWriter<HTMLElementTagNameMap[K]>): typeof MarkdownBuilder;
    static RegisterElementWriter(tagName: string, writer: ElementWriter<Element>): typeof MarkdownBuilder;

    static GetElementWriter<K extends keyof HTMLElementTagNameMap>(tagName: K): ElementWriter<HTMLElementTagNameMap[K]>;
    static GetElementWriter(tagName: string): ElementWriter<Element>;
}
