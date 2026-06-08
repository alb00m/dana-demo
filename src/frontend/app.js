// Database of Tabular Files (State)
const FILES_DATABASE = {
    "source-1": {
        id: "source-1",
        name: "payments_january_2026.xlsx",
        size: "1.2 МБ",
        status: "reconciled",
        sheets: ["Sheet1", "Metadata_Info"],
        activeSheet: "Sheet1",
        sheetsData: {
            "Sheet1": {
                mappings: [
                    { raw: "Дата платежа", canonical: "payment_date", type: "date" },
                    { raw: "Сумма", canonical: "amount", type: "number" },
                    { raw: "Контрагент", canonical: "counterparty", type: "string" },
                    { raw: "Статус", canonical: "status", type: "string" }
                ],
                rows: [
                    { payment_date: "2026-01-15", amount: 150000, counterparty: "ABC LLP", status: "Paid" },
                    { payment_date: "2026-01-18", amount: 85000, counterparty: "Techno LLC", status: "Pending" },
                    { payment_date: "2026-01-20", amount: 420000, counterparty: "Starlight Corp", status: "Paid" },
                    { payment_date: "2026-01-22", amount: -1500, counterparty: "Defect Group", status: "Failed" }
                ],
                validations: [
                    { rule: "Проверка на пустые ячейки (Null)", status: "success", detail: "0 пустых ячеек в обязательных полях." },
                    { rule: "Контроль типов данных", status: "success", detail: "Все колонки приведены к соответствующим типам." },
                    { rule: "Ограничение положительных сумм", status: "warning", detail: "Строка 4 содержит отрицательное значение суммы (-1500)." },
                    { rule: "Сверка данных с реестром СУБД", status: "error", detail: "Строка 4 ('Defect Group') отсутствует в реестре транзакций PostgreSQL." }
                ]
            },
            "Metadata_Info": {
                mappings: [
                    { raw: "Параметр", canonical: "meta_key", type: "string" },
                    { raw: "Значение", canonical: "meta_value", type: "string" }
                ],
                rows: [
                    { meta_key: "Автор", meta_value: "Бухгалтерия" },
                    { meta_key: "Регион", meta_value: "РК" }
                ],
                validations: [
                    { rule: "Проверка метаданных", status: "success", detail: "Ошибок не обнаружено." }
                ]
            }
        }
    }
};

// Global Conversation Thread State
let currentActiveFileId = "source-1";
let chatMessagesLog = [
    { sender: "agent", type: "text", text: "Здравствуйте! Я загрузил и нормализовал файл **payments_january_2026.xlsx**.<br><br>• Извлечено листов: 2.<br>• Выполнен маппинг колонок через NLP-агент (кэш сэкономил 94% токенов).<br><br>⚠️ Обнаружено предупреждение: в таблице найдена отрицательная сумма на строке 4 (-1500). Ниже представлены интерактивные инструменты для работы с файлом." },
    { sender: "agent", type: "widget", fileId: "source-1" },
    { sender: "user", type: "text", text: "Какие расхождения были найдены при сверке с БД?" },
    { sender: "agent", type: "text", text: "При сверке с реестром PostgreSQL (логика контроля версий VCS):<br><br>• <strong>Строки 1-3</strong> успешно сопоставлены с существующими транзакциями.<br>• <strong>Строка 4</strong> (Defect Group, сумма -1500) отсутствует в БД. Система создала временную ветку сверки `rev_2026_01_22_a` для ручной проверки администратором." }
];

// DOM elements
const body = document.body;
const themeToggle = document.getElementById("theme-toggle");
const chatDropZone = document.getElementById("chat-drop-zone");
const dragOverlay = document.getElementById("drag-overlay");
const chatOnboarding = document.getElementById("chat-onboarding");
const chatMessages = document.getElementById("chat-messages");
const chatForm = document.getElementById("chat-form");
const chatInput = document.getElementById("chat-input");
const attachmentBtn = document.getElementById("attachment-btn");
const fileInput = document.getElementById("file-input");
const uploadCardBtn = document.getElementById("upload-card-btn");

// Initialization
document.addEventListener("DOMContentLoaded", () => {
    setupTheme();
    setupEventListeners();
    loadConversation();
});

// Theme support
function setupTheme() {
    const cachedTheme = localStorage.getItem("theme") || "dark";
    if (cachedTheme === "light") {
        body.classList.replace("dark-theme", "light-theme");
    } else {
        body.classList.replace("light-theme", "dark-theme");
    }
}

// Load current chat view log
function loadConversation() {
    chatMessages.innerHTML = "";
    if (chatMessagesLog.length === 0) {
        chatOnboarding.classList.remove("hidden");
    } else {
        chatOnboarding.classList.add("hidden");
        chatMessagesLog.forEach(msg => {
            if (msg.type === "text") {
                appendChatBubble(msg.sender, msg.text);
            } else if (msg.type === "widget") {
                appendExplorerWidgetBubble(msg.fileId);
            }
        });
    }
    scrollViewport();
}

// Append normal text message bubbles
function appendChatBubble(sender, htmlText) {
    const bubble = document.createElement("div");
    bubble.className = `chat-bubble ${sender}`;
    bubble.innerHTML = htmlText;
    chatMessages.appendChild(bubble);
}

// Append specialized explorer widgets nested inside bubbles
function appendExplorerWidgetBubble(fileId) {
    const file = FILES_DATABASE[fileId];
    if (!file) return;

    const widgetBubble = document.createElement("div");
    widgetBubble.className = "chat-bubble agent";
    
    let activeTab = "schema"; // schema, preview, validation

    widgetBubble.innerHTML = `
        <div style="font-weight: 600; font-size: 0.9rem;">Инструменты анализа файла:</div>
        
        <div class="bubble-toggle-btns">
            <button class="toggle-widget-btn active" data-tab="schema">Сопоставление схем</button>
            <button class="toggle-widget-btn" data-tab="preview">Просмотр данных</button>
            <button class="toggle-widget-btn" data-tab="validation">Ошибки валидации</button>
        </div>

        <div class="agent-widget">
            <!-- Micro Sheet Selector Tabs -->
            <div class="micro-tabs">
                ${file.sheets.map(sheet => `
                    <div class="micro-tab ${sheet === file.activeSheet ? 'active' : ''}" data-sheet="${sheet}">
                        ${sheet}
                    </div>
                `).join('')}
            </div>

            <!-- Content Area -->
            <div class="widget-content">
                <!-- Loaded dynamically -->
            </div>
        </div>
    `;

    const contentArea = widgetBubble.querySelector(".widget-content");
    const toggleBtns = widgetBubble.querySelectorAll(".toggle-widget-btn");
    const microTabs = widgetBubble.querySelectorAll(".micro-tab");

    // Dynamic inside tab re-renderer
    function renderWidgetContent() {
        const sheet = file.sheetsData[file.activeSheet];
        contentArea.innerHTML = "";

        if (activeTab === "schema") {
            // Render columns lists
            const schemaDiv = document.createElement("div");
            schemaDiv.className = "widget-schema-table";
            
            sheet.mappings.forEach((mapping, idx) => {
                const row = document.createElement("div");
                row.className = "widget-schema-row";
                row.innerHTML = `
                    <span class="raw-field-lbl" title="${mapping.raw}">${mapping.raw}</span>
                    <span class="arrow-lbl">➔</span>
                    <div class="canonical-input-box">
                        <input type="text" 
                               class="canonical-widget-input" 
                               value="${mapping.canonical}" 
                               data-index="${idx}">
                        <span class="type-lbl">${mapping.type}</span>
                    </div>
                `;

                const input = row.querySelector(".canonical-widget-input");
                
                const saveChange = () => {
                    const newVal = input.value.trim().toLowerCase().replace(/\s+/g, '_');
                    if (newVal && newVal !== mapping.canonical) {
                        const oldVal = mapping.canonical;
                        mapping.canonical = newVal;

                        // Sync rows keys
                        sheet.rows.forEach(r => {
                            if (r.hasOwnProperty(oldVal)) {
                                r[newVal] = r[oldVal];
                                delete r[oldVal];
                            }
                        });
                        
                        renderWidgetContent();
                    }
                };

                input.addEventListener("keydown", (e) => {
                    if (e.key === "Enter") saveChange();
                });
                input.addEventListener("blur", saveChange);

                schemaDiv.appendChild(row);
            });
            contentArea.appendChild(schemaDiv);

        } else if (activeTab === "preview") {
            // Render spreadsheet preview table
            const tableContainer = document.createElement("div");
            tableContainer.className = "widget-table-container";
            
            const table = document.createElement("table");
            table.className = "micro-data-table";

            table.innerHTML = `
                <thead>
                    <tr>
                        ${sheet.mappings.map(m => `<th>${m.canonical}</th>`).join('')}
                    </tr>
                </thead>
                <tbody>
                    ${sheet.rows.map(row => `
                        <tr>
                            ${sheet.mappings.map(m => `<td>${row[m.canonical] !== undefined ? row[m.canonical] : ''}</td>`).join('')}
                        </tr>
                    `).join('')}
                </tbody>
            `;
            tableContainer.appendChild(table);
            contentArea.appendChild(tableContainer);

        } else if (activeTab === "validation") {
            // Render validations checklists
            const valList = document.createElement("div");
            valList.style.display = "flex";
            valList.style.flexDirection = "column";
            valList.style.gap = "6px";

            sheet.validations.forEach(val => {
                let badgeClass = "badge-success";
                if (val.status === "error") badgeClass = "badge-error";
                if (val.status === "warning") badgeClass = "badge-warning";

                const valItem = document.createElement("div");
                valItem.className = `val-log-item ${val.status}-log`;
                valItem.innerHTML = `
                    <div style="display:flex; justify-content:space-between; align-items:center; width:100%; margin-bottom: 2px;">
                        <strong>${val.rule}</strong>
                        <span class="badge ${badgeClass}">${val.status.toUpperCase()}</span>
                    </div>
                    <div>${val.detail}</div>
                `;
                valList.appendChild(valItem);
            });
            contentArea.appendChild(valList);
        }
    }

    // Toggle widgets tab handlers
    toggleBtns.forEach(btn => {
        btn.addEventListener("click", () => {
            toggleBtns.forEach(b => b.classList.remove("active"));
            btn.classList.add("active");
            activeTab = btn.dataset.tab;
            renderWidgetContent();
        });
    });

    // Sheet selectors handlers
    microTabs.forEach(tab => {
        tab.addEventListener("click", () => {
            microTabs.forEach(t => t.classList.remove("active"));
            tab.classList.add("active");
            file.activeSheet = tab.dataset.sheet;
            renderWidgetContent();
        });
    });

    renderWidgetContent();
    chatMessages.appendChild(widgetBubble);
}

function scrollViewport() {
    const viewport = document.querySelector(".chat-viewport");
    viewport.scrollTop = viewport.scrollHeight;
}

// Setup Event Listeners
function setupEventListeners() {
    // 1. Theme Toggle
    themeToggle.addEventListener("click", () => {
        if (body.classList.contains("dark-theme")) {
            body.classList.replace("dark-theme", "light-theme");
            localStorage.setItem("theme", "light");
        } else {
            body.classList.replace("light-theme", "dark-theme");
            localStorage.setItem("theme", "dark");
        }
    });

    // 2. Upload Triggers
    uploadCardBtn.addEventListener("click", () => fileInput.click());
    attachmentBtn.addEventListener("click", () => fileInput.click());
    fileInput.addEventListener("change", (e) => {
        if (e.target.files.length > 0) {
            handleFileUpload(e.target.files[0]);
        }
    });

    // 3. Drag and Drop events
    chatDropZone.addEventListener("dragover", (e) => {
        e.preventDefault();
        chatDropZone.classList.add("drag-over");
    });
    chatDropZone.addEventListener("dragleave", () => {
        chatDropZone.classList.remove("drag-over");
    });
    chatDropZone.addEventListener("drop", (e) => {
        e.preventDefault();
        chatDropZone.classList.remove("drag-over");
        if (e.dataTransfer.files.length > 0) {
            handleFileUpload(e.dataTransfer.files[0]);
        }
    });

    // 4. Send query submissions
    chatForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const query = chatInput.value.trim();
        if (!query) return;

        chatOnboarding.classList.add("hidden");

        // Save and show user bubble
        chatMessagesLog.push({ sender: "user", type: "text", text: query });
        appendChatBubble("user", query);
        chatInput.value = "";
        scrollViewport();

        // Simulate agent chatbot response
        triggerDanaAnalyst(query);
    });
}

// Handle dynamic file uploads and runs the step progress logging inside chat
function handleFileUpload(file) {
    const validExts = ["xlsx", "xls", "csv"];
    const ext = file.name.split(".").pop().toLowerCase();
    
    if (!validExts.includes(ext)) {
        alert("Формат файла не поддерживается. Загрузите .xlsx, .xls или .csv таблицы.");
        return;
    }

    chatOnboarding.classList.add("hidden");

    // 1. Show user loading card bubble
    appendChatBubble("user", `Загружен файл для анализа: <code>${file.name}</code>`);
    scrollViewport();

    // 2. Append progress logger bubble from agent
    const pipelineBubble = document.createElement("div");
    pipelineBubble.className = "chat-bubble agent";
    pipelineBubble.innerHTML = `
        <div style="font-weight: 600; font-size: 0.9rem; margin-bottom: 8px;">Анализ файла: <code>${file.name}</code></div>
        <div class="widget-pipeline-status">
            <div class="pipeline-log-row active" id="log-1">
                <span class="log-bullet"></span>
                <span class="log-text">Сохранение файла в raw S3 бакет...</span>
            </div>
            <div class="pipeline-log-row pending" id="log-2">
                <span class="log-bullet"></span>
                <span class="log-text">Извлечение листов и данных...</span>
            </div>
            <div class="pipeline-log-row pending" id="log-3">
                <span class="log-bullet"></span>
                <span class="log-text">Запуск NLP Schema Mapping Agent...</span>
            </div>
            <div class="pipeline-log-row pending" id="log-4">
                <span class="log-bullet"></span>
                <span class="log-text">SQL проверки ограничений данных...</span>
            </div>
            <div class="pipeline-log-row pending" id="log-5">
                <span class="log-bullet"></span>
                <span class="log-text">Сверка с мастер-БД и логика версий VCS...</span>
            </div>
        </div>
    `;
    chatMessages.appendChild(pipelineBubble);
    scrollViewport();

    // Pipeline steps logs config
    const logs = [
        { id: 1, doneText: "Файл успешно сохранен в S3 (MinIO)." },
        { id: 2, doneText: "Структура листов успешно разобрана." },
        { id: 3, doneText: "NLP маппинг выполнен (кэшировано)." },
        { id: 4, doneText: "Валидация ограничений данных завершена." },
        { id: 5, doneText: "Сверка данных окончена (создана ревизия VCS)." }
    ];

    let currentLog = 0;

    function runPipeline() {
        if (currentLog >= logs.length) {
            // Pipeline complete, save file state to DB
            const newId = `source-${Date.now()}`;
            FILES_DATABASE[newId] = createMockFile(newId, file.name);
            currentActiveFileId = newId;

            // Remove loading bubble
            chatMessages.removeChild(pipelineBubble);

            // Add final agent text and widget bubbles
            const textResponse = `Файл **${file.name}** успешно загружен и сверен.<br><br>• Маппинг выполнен автоматически.<br>• Вы можете скорректировать названия в интерактивной таблице ниже.`;
            chatMessagesLog.push({ sender: "agent", type: "text", text: textResponse });
            chatMessagesLog.push({ sender: "widget", fileId: newId });
            
            appendChatBubble("agent", textResponse);
            appendExplorerWidgetBubble(newId);
            scrollViewport();
            return;
        }

        const current = logs[currentLog];
        const row = document.getElementById(`log-${current.id}`);
        row.classList.replace("active", "done");
        row.querySelector(".log-text").textContent = current.doneText;

        if (current.id < 5) {
            const nextRow = document.getElementById(`log-${current.id + 1}`);
            nextRow.classList.replace("pending", "active");
        }

        currentLog++;
        setTimeout(runPipeline, 800); // 800ms per step
    }

    setTimeout(runPipeline, 800);
}

// Generate new mock database files
function createMockFile(id, filename) {
    const isCsv = filename.endsWith(".csv");
    return {
        id: id,
        name: filename,
        size: isCsv ? "14 КБ" : "710 КБ",
        status: "reconciled",
        sheets: isCsv ? ["default"] : ["Reconciliation_Data", "Reference_Table"],
        activeSheet: isCsv ? "default" : "Reconciliation_Data",
        sheetsData: isCsv ? {
            "default": {
                mappings: [
                    { raw: "Дата платежа", canonical: "payment_date", type: "date" },
                    { raw: "Сумма", canonical: "amount", type: "number" },
                    { raw: "Контрагент", canonical: "counterparty", type: "string" }
                ],
                rows: [
                    { payment_date: "2026-03-01", amount: 200000, counterparty: "Techno LLC" },
                    { payment_date: "2026-03-02", amount: 45000, counterparty: "Retail Group" }
                ],
                validations: [
                    { rule: "Контроль данных СУБД", status: "success", detail: "Конфликты не обнаружены." }
                ]
            }
        } : {
            "Reconciliation_Data": {
                mappings: [
                    { raw: "Дата", canonical: "payment_date", type: "date" },
                    { raw: "Платеж", canonical: "amount", type: "number" },
                    { raw: "Получатель", canonical: "counterparty", type: "string" }
                ],
                rows: [
                    { payment_date: "2026-04-10", amount: 99000, counterparty: "Gazprom OJSC" },
                    { payment_date: "2026-04-11", amount: -400, counterparty: "Erroneous Ltd" }
                ],
                validations: [
                    { rule: "Проверка на пустые значения", status: "success", detail: "Все поля заполнены корректно." },
                    { rule: "Проверка знака сумм", status: "warning", detail: "Строка 2: обнаружена отрицательная сумма (-400)." }
                ]
            },
            "Reference_Table": {
                mappings: [
                    { raw: "Код", canonical: "code", type: "string" },
                    { raw: "Описание", canonical: "description", type: "string" }
                ],
                rows: [
                    { code: "A100", description: "Обычный платеж" },
                    { code: "B200", description: "Налоговый вычет" }
                ],
                validations: [
                    { rule: "Целостность мета-ссылок", status: "success", detail: "Все коды верифицированы." }
                ]
            }
        }
    };
}

// Chatbot Answers Logic
function triggerDanaAnalyst(query) {
    const thinkingBubble = document.createElement("div");
    thinkingBubble.className = "chat-bubble agent thinking-bubble";
    thinkingBubble.innerHTML = `
        <div class="thinking-dot"></div>
        <div class="thinking-dot"></div>
        <div class="thinking-dot"></div>
    `;
    chatMessages.appendChild(thinkingBubble);
    scrollViewport();

    const lowerQuery = query.toLowerCase();
    let responseText = "";

    setTimeout(() => {
        chatMessages.removeChild(thinkingBubble);

        if (lowerQuery.includes("схем") || lowerQuery.includes("маппинг") || lowerQuery.includes("mapping") || lowerQuery.includes("column")) {
            responseText = "Для сопоставления схем NLP-агент находит ближайшие соответствия заголовков и эталонных полей СУБД (кэш NLP сберег 94% токенов). Если авто-сопоставление ошибочно, отредактируйте его прямо в поле ввода в виджете выше. Изменение обновит каноническую модель данных мгновенно.";
        } else if (lowerQuery.includes("ошибк") || lowerQuery.includes("валидац") || lowerQuery.includes("warning") || lowerQuery.includes("error")) {
            responseText = "Валидация ограничений выполняется SQL-агентом. Например, проверяются отрицательные платежи, типы данных и корректность форматов дат. Предупреждения выводятся в последней вкладке виджета сверки и требуют подтверждения оператора для выгрузки.";
        } else if (lowerQuery.includes("git") || lowerQuery.includes("vcs") || lowerQuery.includes("сверк") || lowerQuery.includes("reconcile")) {
            responseText = "В процессе сверки с реестром PostgreSQL используется логика контроля версий данных (VCS). Изменения полей формируют staging-ревизию (например, `rev_2026_01_22_a`), что позволяет просматривать diff, откатывать изменения и объединять расхождения, как в Git.";
        } else {
            responseText = "Я проанализировал данные файла. Извлечены все доступные листы и проверены ограничения типов. Напишите, если хотите узнать о расхождениях с 1С, настроить маппинг колонок или просмотреть лог ошибок СУБД.";
        }

        // Save response to thread log and show
        chatMessagesLog.push({ sender: "agent", type: "text", text: responseText });
        appendChatBubble("agent", responseText);
        scrollViewport();

    }, 1100);
}
