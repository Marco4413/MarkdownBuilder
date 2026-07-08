// @ts-check

/**
 * @param {Element} $src
 * @param {Element} $dst
 */
function MoveChildNodes($src, $dst) {
    // Create a new array from childNodes because childNodes is live.
    // Changing it while iterating does not work.
    for (const $child of Array.from($src.childNodes))
        $dst.appendChild($child);
};

/** @param {string} text */
function RealignText(text) {
    let lines = text.split(/\r\n|\n/);

    let minIndent = Number.POSITIVE_INFINITY;
    for (const line of lines) {
        const match = line.match(/^( *)[^ ]/);
        if (match != null && match[0].length > 0) {
            const indent = match[1].length;
            minIndent = Math.min(minIndent, indent);
        }
    }

    if (Number.isFinite(minIndent)) {
        const trimmer = new RegExp(`^ {${minIndent}}`)
        lines = lines.map(line => {
            const match = trimmer.exec(line);
            if (match == null) return line;
            return line.substring(match[0].length);
        });
    }

    return lines.join("\n");
}

/**
 * @param {string} code
 * @param {string} [languageId]
 */
function CreateCodeBlock(code, languageId) {
    const $code = document.createElement("pre");
    $code.classList.add("code-block");
    if (languageId != null) $code.setAttribute("code-lang", languageId);
    $code.innerText = code;
    return $code;
}

/** @param {string} url */
function UrlToId(url) {
    let candidateId = url;
    const lastSlashIndex = candidateId.lastIndexOf("/");
    if (lastSlashIndex >= 0) candidateId = candidateId.substring(lastSlashIndex+1);

    const lastDotIndex = candidateId.lastIndexOf(".");
    if (lastDotIndex >= 0) candidateId = candidateId.substring(0, lastDotIndex);

    if (candidateId.length <= 0) candidateId = url;

    return candidateId.replaceAll(/[^a-zA-Z\-_]/g, "-");
}

/** @param {Element} $example */
async function SetupAndRunExample($example) {
    /**
     * @param {string} title
     * @param {HTMLElement?} $element
     */
    function WrapWithTitle(title, $element) {
        if ($element == null) return null;
        const $wrapper = document.createElement("div");
        const $title = document.createElement("h3");

        $title.classList.add("example-code-title");
        $title.innerText = title;
        $wrapper.appendChild($title);
        $wrapper.appendChild($element);

        return { $w: $wrapper, $: $element };
    }

    const scriptUrl = $example.getAttribute("script");
    if (scriptUrl == null) {
        throw new Error("example with no script is not allowed");
    }

    const exampleId = UrlToId(scriptUrl);
    const isLocationTarget = location.hash === `#${exampleId}`;

    const $code = document.createElement("div");
    $code.classList.add("example-code");
    $example.appendChild($code);

    /** @param {boolean} [show] */
    let toggleCollapse = (show) => true;

    const $collapse = $example.querySelector(".example-collapse");
    if ($collapse != null) {
        /** @param {boolean} [show] */
        toggleCollapse = (show) => {
            const showItem = show == null
                ? $code.classList.contains("hidden") : show;
            $collapse.textContent = showItem ? "|" : ">";
            $code.classList.toggle("hidden", !showItem)
            return showItem;
        };

        $collapse.addEventListener("click", () => toggleCollapse());
        toggleCollapse(isLocationTarget);
    }

    let input, scriptInput, rawInput, output;

    // let $input, $scriptInput, $rawInput, $output;
    input = WrapWithTitle("Input", $example.querySelector(".example-input"));
    if (input != null) {
        input.$w.classList.toggle("hidden", $example.hasAttribute("no-input"));
        $code.appendChild(input.$w);
    }

    const $exampleTitle = $example.querySelector(".example-title");
    if ($exampleTitle != null) {
        $exampleTitle.id = exampleId;

        /** @type {HTMLAnchorElement?} */
        const $anchor = $exampleTitle.querySelector("a:not([href])");
        if ($anchor != null) {
            $anchor.href = scriptUrl;
            $anchor.addEventListener("click", ev => {
                if (ev.ctrlKey) {
                    ev.preventDefault();

                    location.hash = `#${exampleId}`;
                    navigator.clipboard.writeText(location.href);
                    toggleCollapse(true);
                }
            });
        }
    }

    if (!$example.hasAttribute("no-script-input")) {
        const SCRIPT_SECTION = /\/\/ @script-start(?:\r\n|\n)(.*)\/\/ @script-end(?:\r\n|\n)/s;
        const scriptRequest = await fetch(scriptUrl);
        if (scriptRequest.ok) {
            let scriptText = await scriptRequest.text();

            const scriptMatch = SCRIPT_SECTION.exec(scriptText);
            if (scriptMatch != null) {
                scriptText = scriptMatch[1].trimEnd();
            }

            scriptInput = WrapWithTitle("Script", CreateCodeBlock(
                    RealignText(scriptText), "javascript"));
            scriptInput?.$.classList.add("example-script-input");
        } else {
            console.warn(`could not load '${scriptUrl}': ${scriptRequest.status} - ${scriptRequest.statusText}`);
        }
    }

    if (input != null && !$example.hasAttribute("no-raw-input")) {
        rawInput = WrapWithTitle("Raw Input", CreateCodeBlock(
                RealignText(input.$.innerHTML), "html"));
        rawInput?.$.classList.add("example-raw-input");
    }

    output = WrapWithTitle("Output", CreateCodeBlock("", "markdown"));
    output?.$.classList.add("example-output");

    if (scriptInput != null) $code.appendChild(scriptInput.$w);
    if (input       != null) $code.appendChild(input.$w);
    if (rawInput    != null) $code.appendChild(rawInput.$w);
    if (output      != null) $code.appendChild(output.$w);

    if (isLocationTarget) $exampleTitle?.scrollIntoView({ behavior: "smooth" });

    try { // run example
        const module = await import(scriptUrl);
        /** @type {(($input: Element) => Promise<string>|string)?} */
        const runner = module.default;
        if (runner == null) {
            throw new Error(`example '${scriptUrl}' does not provide a runner`);
        }

        const markdown = await runner(
                input?.$ ?? document.createElement("div"));
        if (output != null) output.$.innerText = markdown;
    } catch (error) {
        $example.classList.add("example-error");
        throw error;
    }

    return $example;
};

window.addEventListener("load", () => {
    document.querySelectorAll(".example").forEach($example =>
            SetupAndRunExample($example).catch(console.error));
});
