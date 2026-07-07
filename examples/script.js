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

/** @param {Element} $example */
async function SetupExample($example) {
    /**
     * @param {string} title
     * @param {Element?} $element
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

    /** @type {(($input: Element) => Promise<string>|string)?} */
    let runner = null;

    const $code = document.createElement("div");
    $code.classList.add("example-code");
    $example.appendChild($code);

    const $collapse = $example.querySelector(".example-collapse");
    if ($collapse != null) {
        $code.classList.add("hidden");
        $collapse.textContent = ">";
        $collapse.addEventListener("click", () => {
            const isHidden = $code.classList.contains("hidden");
            $collapse.textContent = isHidden ? "|" : ">";
            $code.classList.toggle("hidden", !isHidden)
        });
    }

    let input, scriptInput, rawInput, output;

    // let $input, $scriptInput, $rawInput, $output;
    input = WrapWithTitle("Input", $example.querySelector(".example-input"));
    if (input != null) {
        input.$w.classList.toggle("hidden", $example.hasAttribute("no-input"));
        $code.appendChild(input.$w);
    }

    const script = $example.getAttribute("script");
    if (script == null) return $example;

    try {
        const module = await import(script);
        runner = module.default;
    } catch (error) {
        console.error(error);
    }

    if (runner == null) return $example;

    if (!$example.hasAttribute("no-script-input")) {
        const SCRIPT_SECTION = /\/\/ @script-start(?:\r\n|\n)(.*)\/\/ @script-end(?:\r\n|\n)/s;
        let scriptText = await fetch(script).then(r => r.text());

        const scriptMatch = SCRIPT_SECTION.exec(scriptText);
        if (scriptMatch != null) {
            scriptText = scriptMatch[1].trimEnd();
        }

        scriptInput = WrapWithTitle("Script", CreateCodeBlock(
                RealignText(scriptText), "javascript"));
        scriptInput?.$.classList.add("example-script-input");
    }

    if (input != null && !$example.hasAttribute("no-raw-input")) {
        rawInput = WrapWithTitle("Raw Input", CreateCodeBlock(
                RealignText(input.$.innerHTML), "html"));
        rawInput?.$.classList.add("example-raw-input");
    }

    let markdown = "";
    try {
        markdown = await runner(
                input?.$ ?? document.createElement("div"));
    } catch (error) {
        console.error(error);
    }

    output = WrapWithTitle("Output", CreateCodeBlock(markdown, "markdown"));
    output?.$.classList.add("example-output");

    // if ($scriptInput != null) $code.appendChild(WrapWithTitle("Script",    $scriptInput));
    // if ($input       != null) $code.appendChild(WrapWithTitle("Input",     $input));
    // if ($rawInput    != null) $code.appendChild(WrapWithTitle("Raw Input", $rawInput));
    // if ($output      != null) $code.appendChild(WrapWithTitle("Output",    $output));

    if (scriptInput != null) $code.appendChild(scriptInput.$w);
    if (input       != null) $code.appendChild(input.$w);
    if (rawInput    != null) $code.appendChild(rawInput.$w);
    if (output      != null) $code.appendChild(output.$w);

    return $example;
};

window.addEventListener("load", () => {
    document.querySelectorAll(".example").forEach(SetupExample);
});
