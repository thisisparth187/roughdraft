(function () {
  const BUTTON_CLASS = "rd-compose-btn";
  const PANEL_CLASS = "rd-panel";
  const DIALOG_SELECTOR = 'div[role="dialog"]';
  const TOOLBAR_SELECTOR = ".btC";
  let scanScheduled = false;
  let activePanel = null;

  function createButton(dialog) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = BUTTON_CLASS;
    btn.title = "Rewrite rough notes into a professional email";
    btn.setAttribute("aria-label", "RoughDraft");

    const mark = document.createElement("span");
    mark.className = "rd-compose-mark";
    mark.setAttribute("aria-hidden", "true");
    mark.textContent = "R";

    const label = document.createElement("span");
    label.textContent = "RoughDraft";

    btn.appendChild(mark);
    btn.appendChild(label);

    btn.addEventListener("click", function (event) {
      event.preventDefault();
      event.stopPropagation();
      openPanel(dialog);
    });

    return btn;
  }

  function scanComposes() {
    if (activePanel && !activePanel.dialog.isConnected) {
      closePanel();
    }

    const dialogs = document.querySelectorAll(DIALOG_SELECTOR);

    dialogs.forEach(function (dialog) {
      const toolbar = dialog.querySelector(TOOLBAR_SELECTOR);
      if (!toolbar) return;
      if (dialog.querySelector("." + BUTTON_CLASS)) return;

      const target = toolbar.querySelector(".aDh") || toolbar;
      target.appendChild(createButton(dialog));
    });
  }

  function scheduleScan() {
    if (scanScheduled) return;
    scanScheduled = true;
    window.setTimeout(function () {
      scanScheduled = false;
      scanComposes();
    }, 100);
  }

  function setPanelStatus(panel, text, isError) {
    const status = panel.querySelector(".rd-panel-status");
    status.textContent = text || "";
    status.classList.toggle("rd-panel-status-error", Boolean(isError));
  }

  function escapeHtml(text) {
    return text
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/\n/g, "<br>");
  }

  function insertIntoEmail(dialog, subject, body) {
    const subjectField = dialog.querySelector('input[name="subjectbox"]');
    const bodyField = dialog.querySelector(
      'div[role="textbox"][contenteditable="true"]'
    );

    if (!subjectField || !bodyField) {
      return false;
    }

    const subjectSetter = Object.getOwnPropertyDescriptor(
      window.HTMLInputElement.prototype,
      "value"
    ).set;
    subjectSetter.call(subjectField, subject);
    subjectField.dispatchEvent(new Event("input", { bubbles: true }));

    bodyField.focus();
    bodyField.innerHTML = escapeHtml(body);
    bodyField.dispatchEvent(new InputEvent("input", { bubbles: true }));

    return true;
  }

  function errorMessageFor(code) {
    if (code === "EMPTY") {
      return "Type your rough notes first.";
    }
    if (code === "NO_KEY") {
      return "No API key saved. Click the RoughDraft icon in your toolbar and paste your Gemini API key.";
    }
    return "";
  }

  function repositionPanel() {
    if (!activePanel) return;
    const el = activePanel.el;
    const rect = activePanel.dialog.getBoundingClientRect();
    const gap = 12;
    const margin = 12;
    const width = el.offsetWidth;
    const height = el.offsetHeight;

    let left = rect.right + gap;
    if (left + width > window.innerWidth - margin) {
      left = rect.left - width - gap;
    }
    if (left < margin) {
      left = Math.max(margin, window.innerWidth - width - margin);
    }

    let top = rect.top;
    if (top + height > window.innerHeight - margin) {
      top = window.innerHeight - height - margin;
    }
    if (top < margin) {
      top = margin;
    }

    el.style.left = left + "px";
    el.style.top = top + "px";
  }

  function closePanel() {
    if (!activePanel) return;
    window.removeEventListener("resize", repositionPanel);
    window.removeEventListener("scroll", repositionPanel, true);
    activePanel.el.remove();
    activePanel = null;
  }

  function buildPanel(dialog) {
    const panel = document.createElement("div");
    panel.className = PANEL_CLASS;
    panel.setAttribute("role", "dialog");
    panel.setAttribute("aria-label", "RoughDraft");

    const header = document.createElement("div");
    header.className = "rd-panel-header";

    const heading = document.createElement("div");
    heading.className = "rd-panel-heading";

    const logo = document.createElement("span");
    logo.className = "rd-panel-logo";
    logo.setAttribute("aria-hidden", "true");
    logo.textContent = "R";
    const logoStroke = document.createElement("span");
    logoStroke.className = "rd-logo-stroke";
    logo.appendChild(logoStroke);

    const headingText = document.createElement("div");
    headingText.className = "rd-panel-heading-text";

    const title = document.createElement("span");
    title.className = "rd-panel-title";
    title.textContent = "RoughDraft";

    const tagline = document.createElement("p");
    tagline.className = "rd-panel-tagline";
    tagline.textContent = "Type it rough. Send it professional.";

    headingText.appendChild(title);
    headingText.appendChild(tagline);
    heading.appendChild(logo);
    heading.appendChild(headingText);

    const closeBtn = document.createElement("button");
    closeBtn.type = "button";
    closeBtn.className = "rd-panel-close";
    closeBtn.setAttribute("aria-label", "Close");
    closeBtn.title = "Close";
    const closeIcon = document.createElement("span");
    closeIcon.className = "rd-close-icon";
    closeIcon.setAttribute("aria-hidden", "true");
    closeBtn.appendChild(closeIcon);
    closeBtn.addEventListener("click", closePanel);

    header.appendChild(heading);
    header.appendChild(closeBtn);

    const inputLabel = document.createElement("label");
    inputLabel.className = "rd-panel-label";
    inputLabel.htmlFor = "rd-rough-input";
    inputLabel.textContent = "Your rough text";

    const textarea = document.createElement("textarea");
    textarea.className = "rd-panel-input";
    textarea.id = "rd-rough-input";
    textarea.rows = 5;
    textarea.placeholder = "Type rough, any language… e.g. kal chutti chahiye boss";

    const toneRow = document.createElement("div");
    toneRow.className = "rd-panel-row";

    const toneLabel = document.createElement("span");
    toneLabel.className = "rd-panel-label";
    toneLabel.textContent = "Tone";

    const toneGroup = document.createElement("div");
    toneGroup.className = "rd-tone-group";
    toneGroup.setAttribute("role", "radiogroup");
    toneGroup.setAttribute("aria-label", "Tone");

    let selectedTone = "Formal";
    ["Formal", "Polite", "Short"].forEach(function (tone) {
      const pill = document.createElement("label");
      pill.className = "rd-tone-pill";

      const radio = document.createElement("input");
      radio.type = "radio";
      radio.name = "rd-tone";
      radio.value = tone;
      radio.className = "rd-tone-input";
      radio.checked = tone === "Formal";
      radio.addEventListener("change", function () {
        if (radio.checked) selectedTone = tone;
      });

      const pillText = document.createElement("span");
      pillText.className = "rd-tone-pill-text";
      pillText.textContent = tone;

      pill.appendChild(radio);
      pill.appendChild(pillText);
      toneGroup.appendChild(pill);
    });

    const toneSelect = {
      get value() {
        return selectedTone;
      }
    };

    toneRow.appendChild(toneLabel);
    toneRow.appendChild(toneGroup);

    const generateBtn = document.createElement("button");
    generateBtn.type = "button";
    generateBtn.className = "rd-panel-primary";
    generateBtn.textContent = "Generate";

    const result = document.createElement("div");
    result.className = "rd-panel-result";
    result.hidden = true;

    const resultSubject = document.createElement("div");
    resultSubject.className = "rd-panel-subject";

    const resultBody = document.createElement("div");
    resultBody.className = "rd-panel-body";

    const actions = document.createElement("div");
    actions.className = "rd-panel-actions";

    const insertBtn = document.createElement("button");
    insertBtn.type = "button";
    insertBtn.className = "rd-panel-btn rd-panel-btn-primary";
    insertBtn.textContent = "Insert";

    const copyBtn = document.createElement("button");
    copyBtn.type = "button";
    copyBtn.className = "rd-panel-btn rd-panel-btn-secondary";
    copyBtn.textContent = "Copy";

    actions.appendChild(insertBtn);
    actions.appendChild(copyBtn);

    const footer = document.createElement("div");
    footer.className = "rd-panel-footer";
    footer.appendChild(actions);

    result.appendChild(resultSubject);
    result.appendChild(resultBody);

    const status = document.createElement("p");
    status.className = "rd-panel-status";
    status.setAttribute("aria-live", "polite");

    panel.appendChild(header);
    panel.appendChild(inputLabel);
    panel.appendChild(textarea);
    panel.appendChild(toneRow);
    panel.appendChild(generateBtn);
    panel.appendChild(result);
    panel.appendChild(footer);
    panel.appendChild(status);

    let draft = null;
    let generating = false;

    generateBtn.addEventListener("click", function () {
      if (generating) return;

      const rough = textarea.value.trim();
      if (!rough) {
        setPanelStatus(panel, "Type your rough notes first.", true);
        textarea.focus();
        return;
      }

      if (!chrome.runtime?.id) {
        setPanelStatus(
          panel,
          "Extension was reloaded. Refresh this Gmail tab.",
          true
        );
        return;
      }

      generating = true;
      generateBtn.disabled = true;
      generateBtn.textContent = "Generating…";
      result.hidden = true;
      draft = null;
      setPanelStatus(panel, "Writing your email...", false);

      chrome.runtime.sendMessage(
        { type: "generate", text: rough, tone: toneSelect.value },
        function (response) {
          generating = false;
          generateBtn.disabled = false;
          generateBtn.textContent = "Generate";

          if (chrome.runtime.lastError) {
            setPanelStatus(
              panel,
              "Extension error: " + chrome.runtime.lastError.message,
              true
            );
            return;
          }

          console.log("[RoughDraft] response", response);

          if (!response) {
            setPanelStatus(panel, "Extension error: no response from background.", true);
            return;
          }

          if (!response.ok) {
            const mapped = errorMessageFor(response.error);
            setPanelStatus(panel, mapped || response.error, true);
            return;
          }

          draft = { subject: response.subject, body: response.body };
          resultSubject.textContent = "Subject: " + draft.subject;
          resultBody.textContent = draft.body;
          result.hidden = false;
          repositionPanel();
          setPanelStatus(panel, "", false);
        }
      );
    });

    insertBtn.addEventListener("click", function () {
      if (!draft) return;
      const ok = insertIntoEmail(dialog, draft.subject, draft.body);
      if (!ok) {
        setPanelStatus(
          panel,
          "Could not find the email fields. Make sure the compose window is still open.",
          true
        );
        return;
      }
      setPanelStatus(panel, "Inserted into your email.", false);
    });

    copyBtn.addEventListener("click", function () {
      if (!draft) return;
      const text = "Subject: " + draft.subject + "\n\n" + draft.body;
      navigator.clipboard.writeText(text).then(
        function () {
          copyBtn.textContent = "Copied";
          window.setTimeout(function () {
            copyBtn.textContent = "Copy";
          }, 1500);
        },
        function () {
          setPanelStatus(panel, "Could not copy. Select the text and copy manually.", true);
        }
      );
    });

    return panel;
  }

  function openPanel(dialog) {
    if (activePanel) {
      closePanel();
    }

    const el = buildPanel(dialog);
    document.body.appendChild(el);
    activePanel = { el: el, dialog: dialog };

    repositionPanel();
    window.addEventListener("resize", repositionPanel);
    window.addEventListener("scroll", repositionPanel, true);

    const textarea = el.querySelector(".rd-panel-input");
    if (textarea) textarea.focus();
  }

  const observer = new MutationObserver(scheduleScan);
  observer.observe(document.documentElement, {
    childList: true,
    subtree: true
  });

  scheduleScan();
})();
