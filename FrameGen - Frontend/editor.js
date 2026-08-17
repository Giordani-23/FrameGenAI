(function () {
    // ============ DOM REFERENCES ============
    const inputName = document.getElementById('input-name');
    const selectSize = document.getElementById('select-size');
    const orientInput = document.getElementById('select-orientation');
    const slotsInput = document.getElementById('select-slots');
    const inputTitle = document.getElementById('input-title');
    const inputSubtext = document.getElementById('input-subtext');
    const pickerTitleColor = document.getElementById('picker-title-color');
    const pickerSubtextColor = document.getElementById('picker-subtext-color');
    const canvasFrame = document.getElementById('canvas-frame');
    const canvasSlots = document.getElementById('canvas-slots');
    const canvasTitle = document.getElementById('canvas-title');
    const canvasSubtext = document.getElementById('canvas-subtext');
    const orientBtns = document.querySelectorAll('.orientation-btn');
    const slotsBtns = document.querySelectorAll('.slots-btn');
    const btnNextAi = document.getElementById('btn-next-ai');
    const tabAi = document.getElementById('tab-ai');

    // ============ HELPERS ============
    const paperDimensions = {
        '4r': { portrait: { w: 400, h: 600 }, landscape: { w: 600, h: 400 } },
        '2r': { portrait: { w: 300, h: 420 }, landscape: { w: 420, h: 300 } },
        'strip': { portrait: { w: 200, h: 600 }, landscape: { w: 600, h: 200 } }
    };

    function getConfig() {
        return {
            name: inputName ? inputName.value || 'My Custom Frame' : 'My Custom Frame',
            paperSize: selectSize ? selectSize.value || '4R' : '4R',
            orientation: orientInput ? orientInput.value || 'Portrait' : 'Portrait',
            photoSlots: slotsInput ? parseInt(slotsInput.value) || 2 : 2,
            extraTitle: inputTitle ? inputTitle.value || 'Party Event' : 'Party Event',
            subtext: inputSubtext ? inputSubtext.value || '10/08/2026' : '10/08/2026',
            titleColor: pickerTitleColor ? pickerTitleColor.value : '#1f2937',
            subtextColor: pickerSubtextColor ? pickerSubtextColor.value : '#6b7280'
        };
    }

    function saveConfig() {
        localStorage.setItem('pendingFrameConfig', JSON.stringify(getConfig()));
    }

    function createCanvasSlot(index) {
        const el = document.createElement('div');
        el.className = 'w-full flex-grow border-2 border-dashed border-gray-300 bg-gray-50 flex items-center justify-center rounded min-h-0';
        el.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" class="h-8 w-8 text-gray-300" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>`;
        return el;
    }

    function renderCanvasSlots(count) {
        if (!canvasSlots) return;
        canvasSlots.innerHTML = '';
        const n = Math.max(1, Math.min(count, 4));

        if (n === 4) {
            canvasSlots.className = 'w-full flex-grow grid grid-cols-2 grid-rows-2 gap-2 mb-4';
        } else {
            canvasSlots.className = 'w-full flex-grow flex flex-col gap-2 mb-4';
        }

        for (let i = 1; i <= n; i++) {
            canvasSlots.appendChild(createCanvasSlot(i));
        }
    }

    function applyCanvasDimensions() {
        if (!canvasFrame || !selectSize || !orientInput) return;
        const sizeKey = (selectSize.value || '4r').toLowerCase();
        const orientKey = (orientInput.value || 'Portrait').toLowerCase();
        const dims = (paperDimensions[sizeKey] && paperDimensions[sizeKey][orientKey]) 
            ? paperDimensions[sizeKey][orientKey] 
            : paperDimensions['4r']['portrait'];

        canvasFrame.style.width = `${dims.w}px`;
        canvasFrame.style.height = `${dims.h}px`;
    }

    function syncOrientationUI() {
        orientBtns.forEach(b => {
            b.className = b.dataset.orientation === orientInput.value
                ? 'orientation-btn flex-1 bg-white text-brand-purple text-sm py-1.5 rounded shadow-sm font-medium'
                : 'orientation-btn flex-1 text-gray-500 text-sm py-1.5 rounded font-medium hover:text-brand-purple transition';
        });
    }

    function syncSlotsUI() {
        slotsBtns.forEach(b => {
            const badge = b.querySelector('.absolute');
            if (badge) badge.remove();

            if (b.dataset.slots === slotsInput.value) {
                b.className = 'slots-btn border-2 border-brand-purple bg-brand-light/30 rounded-xl p-3 flex flex-col items-center relative';
                const span = document.createElement('span');
                span.className = 'absolute -top-2 -right-2 bg-brand-purple text-white text-[10px] font-bold px-2 py-0.5 rounded-full';
                span.textContent = 'Active';
                b.appendChild(span);
            } else {
                b.className = 'slots-btn border border-gray-200 rounded-xl p-3 flex flex-col items-center hover:border-brand-purple transition';
            }
        });
    }

    function refreshCanvas() {
        applyCanvasDimensions();
        renderCanvasSlots(parseInt(slotsInput.value) || 2);
        if (canvasTitle && inputTitle) {
            canvasTitle.textContent = inputTitle.value || 'Party Event';
            if (pickerTitleColor) canvasTitle.style.color = pickerTitleColor.value;
        }
        if (canvasSubtext && inputSubtext) {
            canvasSubtext.textContent = inputSubtext.value || '10/08/2026';
            if (pickerSubtextColor) canvasSubtext.style.color = pickerSubtextColor.value;
        }
    }

    function onChange() {
        refreshCanvas();
        saveConfig();
    }

    // ============ EVENT LISTENERS ============
    [inputName, inputTitle, inputSubtext, pickerTitleColor, pickerSubtextColor].forEach(el => {
        if (el) el.addEventListener('input', onChange);
    });

    if (selectSize) selectSize.addEventListener('change', onChange);

    orientBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            orientInput.value = btn.dataset.orientation;
            syncOrientationUI();
            onChange();
        });
    });

    slotsBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            slotsInput.value = btn.dataset.slots;
            syncSlotsUI();
            onChange();
        });
    });

    if (btnNextAi) {
        btnNextAi.addEventListener('click', () => {
            saveConfig();
            window.location.href = 'editor-ai.html';
        });
    }

    if (tabAi) {
        tabAi.addEventListener('click', (e) => {
            e.preventDefault();
            saveConfig();
            window.location.href = 'editor-ai.html';
        });
    }

    // ============ INIT ON PAGE LOAD ============
    document.addEventListener('DOMContentLoaded', () => {
        let config = null;
        try {
            const raw = localStorage.getItem('pendingFrameConfig');
            if (raw) config = JSON.parse(raw);
        } catch (e) { /* ignore */ }

        if (config) {
            if (inputName && config.name) inputName.value = config.name;
            if (selectSize && config.paperSize) selectSize.value = config.paperSize;
            if (orientInput && config.orientation) orientInput.value = config.orientation;
            if (slotsInput && config.photoSlots) slotsInput.value = String(config.photoSlots);
            if (inputTitle && config.extraTitle) inputTitle.value = config.extraTitle;
            if (inputSubtext && config.subtext) inputSubtext.value = config.subtext;
            if (pickerTitleColor && config.titleColor) pickerTitleColor.value = config.titleColor;
            if (pickerSubtextColor && config.subtextColor) pickerSubtextColor.value = config.subtextColor;
        }

        syncOrientationUI();
        syncSlotsUI();
        refreshCanvas();
    });
})();
