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
    /** @type {(($input: Element) => Promise<string>|string)?} */
    let runner = null;

    const $description = $example.firstElementChild;
    $description?.remove();

    const $code = document.createElement("div");
    $code.classList.add("example-code");
    MoveChildNodes($example, $code);

    if ($description != null) {
        $example.appendChild($description);
    }

    $example.appendChild($code);

    const script = $example.getAttribute("script");
    if (script == null) return $example;

    try {
        const module = await import(script);
        runner = module.default;
    } catch (error) {
        console.error(error);
    }

    if (runner == null) return $example;

    const $input = $code.querySelector(".example-input");
    $input?.classList.toggle("hidden", $example.hasAttribute("no-input"));

    if (!$example.hasAttribute("no-script-input")) {
        const SCRIPT_SECTION = /\/\/ @script-start(?:\r\n|\n)(.*)\/\/ @script-end(?:\r\n|\n)/s;
        let scriptText = await fetch(script).then(r => r.text());

        const scriptMatch = SCRIPT_SECTION.exec(scriptText);
        if (scriptMatch != null) {
            scriptText = scriptMatch[1].trimEnd();
        }

        const $scriptInput = CreateCodeBlock(
                RealignText(scriptText), "javascript");
        $scriptInput.classList.add("example-script-input");
        if ($input != null) {
            $input.insertAdjacentElement("beforebegin", $scriptInput);
        } else {
            $code.appendChild($scriptInput);
        }
    }

    if ($input != null && !$example.hasAttribute("no-raw-input")) {
        const $rawInput = CreateCodeBlock(
                RealignText($input.innerHTML), "html");
        $rawInput.classList.add("example-raw-input");
        $code.appendChild($rawInput);
    }

    let markdown = "";
    try {
        markdown = await runner(
                $input ?? document.createElement("div"));
    } catch (error) {
        console.error(error);
    }

    const $output = CreateCodeBlock(markdown, "markdown");
    $output.classList.add("example-output");
    $code.appendChild($output);

    return $example;
};

window.addEventListener("load", () => {
    document.querySelectorAll(".example").forEach(SetupExample);
});
