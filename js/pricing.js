document.getElementById("currentYear").textContent = new Date().getFullYear();

document.addEventListener("DOMContentLoaded", function () {
    // --- 設定オブジェクト ---
    const priceConfig = {
        base: 8000,
        cg: {
            "1": { price: 5000, text: "3DCGワンポイント演出" },
            "2": { price: 40000, text: "3DCG空間演出" }
        },
        p: {
            "1": { price: 0, text: "合唱人数(1人)"},
            "2": { price: 2000, text: "合唱人数(2人)" },
            "3": { price: 4000, text: "合唱人数(3人)" },
            "4": { price: 6000, text: "合唱人数(4人)" },
            "5": { price: 8000, text: "合唱人数(5人以上)" }
        },
        d: { "2w": { price: 20000, text: "特急対応(2週間以内)" } },
        os: {
            "st": { price: 15000, text: "MVスタイル(ストーリー)" },
            "ly": { price: 5000, text: "MVスタイル(リリック)" }
        },
        opt: {
            hs: { price: 2000, text: "立ち絵の髪揺れ" },
            sb: { price: 4000, text: "絵コンテ打ち合わせ"},
            pt: { price: 4000, text: "実績公開時期の指定" },
            il: { price: 5000, text: "イラスト加工・レイヤー分け作業" },
            su: { addRate: 0.3, text: "二次使用料" },
            cu: { addRate: 0.5, text: "商用利用" },
            nc: { multiplier: 1.5, text: "クレジット記載なし" },
            ct: { multiplier: 1.5, text: "著作権譲渡" },
            np: { multiplier: 2, text: "ポートフォリオ掲載不可" },
            bd: { isDiscount: true, text: "駆け出しクリエイター応援値引き" }
        }
    };

    const summaryMap = [
        { label: "お名前", name: "pn", placeholder: "(未記入)" },
        { label: "依頼内容", name: "t" },
        { label: "MVスタイル", name: "cs", condition: (formData) => formData.get('t') === 'c' },
        { label: "MVスタイル", name: "os", condition: (formData) => formData.get('t') === 'o' },
        { label: "納期の希望", name: "d" },
        { label: "3DCGの使用", name: "cg" },
        { 
            label: "合唱人数", name: "p", 
            condition: (formData) => {
                const cs = formData.get('cs');
                const os = formData.get('os');
                return cs === 'hg' || cs === 'og' || os === 'o-cho';
            }
        },
        { label: "追加オプション", name: "opt", type: 'checkboxGroup' },
        { label: "ご希望の連絡手段", name: "ct" },
        { label: "備考", name: "msg", placeholder: "(未記入)" }
    ];

    // --- 要素の取得 ---
    const form = document.getElementById("requestForm");
    const allInputs = form.querySelectorAll('select, input[type="checkbox"], textarea');
    const totalDisplay = document.getElementById("totalDisplay");
    const myTypeSelect = document.querySelector('select[name="t"]');
    const contactSelect = document.getElementById("contactSelect");
    const deliverySelect = document.querySelector('select[name="d"]');
    const cgSelect = document.querySelector('select[name="cg"]');
    const deadlineWarning = document.getElementById('deadline-warning');
    const coverStyleSelect = document.querySelector('select[name="cs"]');
    const originalStyleSelect = document.querySelector('select[name="os"]');
    const breakdownContainer = document.getElementById('price-breakdown');
    const resetButton = document.getElementById('resetButton');
    const revisionInfo = document.getElementById('revision-info');
    const revisionText = document.getElementById('revision-text');
    
    const uiGroups = {
        t: {
            c: [document.getElementById("coverOptions")],
            o: [document.getElementById("originalOptions"), document.getElementById("originalOptions-checkbox")]
        },
        ct: {
            email: [document.getElementById("mailaddress")],
            discord: [document.getElementById("discordDM")], slack: [document.getElementById("slackDM")]
        }
    };

    let lastCalculatedTotal = 0;

    // --- 関数定義 ---
    function calculate() {
        const formData = new FormData(form);
        const breakdown = { items: [{ text: '基本料金', price: priceConfig.base }], multipliers: [], hasDiscount: false };
        let total = priceConfig.base;
        const addItem = (config, value) => {
            if (config && config[value]) {
                const item = config[value];
                if (typeof item.price === 'number') {
                    total += item.price;
                    breakdown.items.push({ text: item.text, price: item.price });
                }
            }
        };
        addItem(priceConfig.cg, formData.get("cg"));
        addItem(priceConfig.d, formData.get("d"));
        addItem(priceConfig.os, formData.get("os"));
        const coverStyle = formData.get("cs");
        const originalStyle = formData.get("os");
        if (coverStyle === 'hg' || coverStyle === 'og' || originalStyle === 'o-cho') {
            addItem(priceConfig.p, formData.get("p"));
        }
        
        const selectedOpts = formData.getAll('opt');
        selectedOpts.forEach(value => {
            const effect = priceConfig.opt[value];
            if (!effect) return;
            addItem(priceConfig.opt, value);
            if (effect.isDiscount) {
                breakdown.hasDiscount = true;
            }
        });

        let rateChargeTotal = 0;
        selectedOpts.forEach(value => {
            const effect = priceConfig.opt[value];
            if (!effect || !effect.addRate) return;

            const extraCharge = Math.round(total * effect.addRate);
            rateChargeTotal += extraCharge;
            breakdown.multipliers.push(`${effect.text} (+${Math.round(effect.addRate * 100)}%): ¥${extraCharge.toLocaleString()}`);
        });

        let finalTotal = total + rateChargeTotal;
        selectedOpts.forEach(value => {
            const effect = priceConfig.opt[value];
            if (!effect || !effect.multiplier) return;

            const before = finalTotal;
            finalTotal = Math.round(finalTotal * effect.multiplier);
            const diff = finalTotal - before;
            breakdown.multipliers.push(`${effect.text} (×${effect.multiplier}): ¥${diff.toLocaleString()}`);
        });
        
        let discountAmount = 0;
        if (breakdown.hasDiscount) {
            const discountedTotal = finalTotal / 1.3;
            const totalAfterFloor = Math.max(discountedTotal, 8000);
            discountAmount = finalTotal - totalAfterFloor;
            finalTotal = totalAfterFloor;
        }

        const subTotal = Math.round(finalTotal);
        const taxRate = 0.10;
        const taxAmount = Math.floor(subTotal * taxRate);
        
        lastCalculatedTotal = subTotal + taxAmount;
        totalDisplay.textContent = `🧮 参考料金：¥${lastCalculatedTotal.toLocaleString()}（税込）`;
        
        let breakdownHtml = '<ul>';
        breakdown.items.forEach(item => {
            breakdownHtml += `<li><span class="item-text">${item.text}</span><span class="item-price">¥${item.price.toLocaleString()}</span></li>`;
        });
        breakdownHtml += '</ul>';
        if (breakdown.multipliers.length > 0) {
            breakdownHtml += `<div class="summary-item">${breakdown.multipliers.join('<br>')}</div>`;
        }
        if (discountAmount > 0) {
            breakdownHtml += `<div class="summary-item">${priceConfig.opt.bd.text}: - ¥${Math.round(discountAmount).toLocaleString()}</div>`;
        }
        
        breakdownHtml += `<div class="summary-item" style="margin-top: 8px; border-top: 1px dashed #ccc; padding-top: 8px;">小計: ¥${subTotal.toLocaleString()}</div>`;
        breakdownHtml += `<div class="summary-item">消費税（10%）: ¥${taxAmount.toLocaleString()}</div>`;

        const showBreakdown = breakdown.items.length > 1 || breakdown.multipliers.length > 0 || discountAmount > 0 || taxAmount > 0;
        
        // ★エラーが起きないよう確実にHTMLへ書き込む
        if (breakdownContainer) {
            breakdownContainer.style.display = showBreakdown ? 'block' : 'none';
            breakdownContainer.innerHTML = breakdownHtml;
        }
    }
    
    function updateUrlFromState() {
        const params = new URLSearchParams();
        allInputs.forEach(input => {
            const name = input.name;
            if (!name || input.disabled || input.closest('[style*="display: none"]')) return;
            if (input.type === 'checkbox') {
                if (input.checked) params.append(name, input.value);
            } else if (input.value) {
                params.append(name, input.value);
            }
        });
        const newUrl = `${window.location.pathname}?${params.toString()}`;
        history.replaceState({}, '', newUrl);
    }

    function applyStateFromUrl() {
        const params = new URLSearchParams(window.location.search);
        params.forEach((value, key) => {
            const elements = form.elements[key];
            if (!elements) return;
            if (elements.nodeName === 'FIELDSET' || (elements.length && !elements.tagName)) { 
                const values = params.getAll(key);
                Array.from(elements).forEach(el => {
                    if (el.type === 'checkbox') el.checked = values.includes(el.value);
                });
            } else {
                elements.value = value;
            }
        });
        updateDependentUI();
    }

    function toggleVisibility(group, selectedKey) {
        Object.entries(group).forEach(([key, elements]) => {
            elements.forEach(el => {
                if(el) el.style.display = (key === selectedKey) ? 'block' : 'none';
            });
        });
    }

    function updateDependentUI() {
        const selectedType = myTypeSelect.value;
        toggleVisibility(uiGroups.t, selectedType);
        toggleVisibility(uiGroups.ct, contactSelect.value);
        if (selectedType !== 'c') { coverStyleSelect.value = ''; }
        if (selectedType !== 'o') { originalStyleSelect.value = ''; }
        const isCoverChorus = (coverStyleSelect.value === 'hg' || coverStyleSelect.value === 'og');
        const isOriginalChorus = (originalStyleSelect.value === 'o-cho');
        const showChorusCount = isCoverChorus || isOriginalChorus;
        const chorusOptionsDiv = document.getElementById('chorusCountOptions');
        const chorusSelect = document.querySelector('select[name="p"]');
        
        chorusOptionsDiv.style.display = showChorusCount ? 'block' : 'none';
        // 表示されている時だけ必須にする
        chorusSelect.required = showChorusCount; 

        if (!showChorusCount) {
            // 非表示になったら選択をリセットする
            chorusSelect.value = ''; 
        }
        const isExpress = (deliverySelect.value === '2w');
        cgSelect.disabled = isExpress;
        deadlineWarning.style.display = isExpress ? 'block' : 'none';
        if (isExpress && cgSelect.value !== '0') { cgSelect.value = '0'; }

        if (revisionInfo && revisionText) {
            const mvTypes = ['c', 'o'];
            const pvTypes = ['3d', 'mg', 'v'];

            if (mvTypes.includes(selectedType)) {
                revisionInfo.style.display = 'block';
                revisionText.textContent = '各ビデオコンテで2回まで無料で修正対応';
                revisionInfo.classList.remove('is-pv');
                revisionInfo.classList.add('is-mv');
            } else if (pvTypes.includes(selectedType)) {
                revisionInfo.style.display = 'block';
                revisionText.textContent = '要相談（擦り合わせた後、回数決定）';
                revisionInfo.classList.remove('is-mv');
                revisionInfo.classList.add('is-pv');
            } else {
                revisionInfo.style.display = 'none';
            }
        }
    }

    function showToast(message) {
        const toast = document.getElementById("toast");
        toast.textContent = message;

        toast.className = "show";

        setTimeout(function(){
            toast.className = toast.className.replace("show", "");
        }, 3000);
    }

    function handleFormChange() {
        updateDependentUI();
        calculate();
        updateUrlFromState();
    }
    
    function copyToClipboard(text, message) {
        navigator.clipboard.writeText(text)
            .then(() => showToast(message))
            .catch(() => showToast("コピーに失敗しました。")); }
    
    function getFullTextFromValue(name, value) {
        if (!value) return null;
        const el = document.querySelector(`select[name="${name}"] option[value="${value}"]`);
        return el ? el.textContent : value;
    }

    function generateFullTextSummary() {
        const formData = new FormData(form);
        const summaryLines = [];
        summaryMap.forEach(item => {
            if (item.condition && !item.condition(formData)) { return; }
            let valueText;
            if (item.type === 'checkboxGroup') {
                const selectedOptions = formData.getAll(item.name);
                if (selectedOptions.length > 0) {
                    valueText = selectedOptions.map(value => 
                        `- ${document.querySelector(`input[name="${item.name}"][value="${value}"]`).parentElement.textContent.trim()}`
                    ).join('\n');
                } else { valueText = 'なし'; }
            } else {
                const value = formData.get(item.name);
                valueText = getFullTextFromValue(item.name, value) || item.placeholder || '(未選択)';
            }
            summaryLines.push(`■${item.label}:\n${valueText}`);
        });
        const summary = `【ご依頼内容のご相談】\n${summaryLines.join('\n\n')}\n---------------------------------\n■参考料金: ¥${lastCalculatedTotal.toLocaleString()}（税込）`;
        return summary.trim();
    }
    
    // --- イベントリスナーと初期化 ---
    
    allInputs.forEach(input => input.addEventListener('change', handleFormChange));

    document.getElementById("shareViaEmail").addEventListener('click', () => {
        const recipientEmail = "mirock.works@gmail.com";
        const subject = "ご依頼内容のご相談";
        const body = `参考料金結果になります。\n\n${window.location.href}\n金額: ¥${lastCalculatedTotal.toLocaleString()}（税込）\n\n--- ご依頼概要（曲名など）をこちらに書いてください。 ---\n\nご確認よろしくお願いいたします。`;
        window.location.href = `mailto:${recipientEmail}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    });

    document.getElementById("shareViaUrl").addEventListener('click', () => copyToClipboard(window.location.href, "このページのURLをコピーしました。"));
    document.getElementById("shareViaText").addEventListener('click', () => copyToClipboard(generateFullTextSummary(), "ご依頼内容をクリップボードにコピーしました。"));
    
    document.getElementById("hamburger").addEventListener("click", function () {
        this.classList.toggle("active");
        document.getElementById("nav-menu").classList.toggle("show");
    });

    resetButton.addEventListener('click', () => {
        window.location.href = window.location.pathname;
    });

    form.addEventListener('submit', (event) => {
        const isConfirmed = confirm('この内容で送信します。よろしいですか？');
        if (!isConfirmed) {
            event.preventDefault(); // 送信を中止
        }
    });

    applyStateFromUrl();
    calculate();
});
