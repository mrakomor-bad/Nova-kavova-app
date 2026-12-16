let coffees = JSON.parse(localStorage.getItem('coffees')) || [];
let currentRating = 5;
let coffeeChart = null;
let expandedCardIndex = null;

let activeFilters = {
    search: '',
    rating: 'all',
    roastery: 'all',
    process: 'all',
    variety: 'all',
    sort: 'newest'
};

// Modály a tlačítka hlavičky
const modal = document.getElementById('coffeeModal');
const openModalBtn = document.getElementById('openModalBtn');
const closeModalBtn = document.getElementById('closeModalBtn');

const settingsModal = document.getElementById('settingsModal');
const openSettingsBtn = document.getElementById('openSettingsBtn');
const closeSettingsBtn = document.getElementById('closeSettingsBtn');
const clearAllDataBtn = document.getElementById('clearAllDataBtn');

const geminiApiKeyInput = document.getElementById('geminiApiKeyInput');
const saveApiKeyBtn = document.getElementById('saveApiKeyBtn');
const apiKeyStatus = document.getElementById('apiKeyStatus');

const scanBtn = document.getElementById('scanBtn');
const scanBtnText = document.getElementById('scanBtnText');
const scanInput = document.getElementById('scanInput');
const scanStatus = document.getElementById('scanStatus');

const exportBtn = document.getElementById('exportBtn');
const importBtn = document.getElementById('importBtn');
const importInput = document.getElementById('importInput');

// Vyhledávání, řazení a sbalitelné panely
const searchInput = document.getElementById('searchInput');
const clearSearchBtn = document.getElementById('clearSearchBtn');
const sortSelect = document.getElementById('sortSelect');

const toggleFiltersBtn = document.getElementById('toggleFiltersBtn');
const filtersPanel = document.getElementById('filtersPanel');
const activeFilterCount = document.getElementById('activeFilterCount');
const resetFiltersBtn = document.getElementById('resetFiltersBtn');

const toggleStatsBtn = document.getElementById('toggleStatsBtn');
const statsPanel = document.getElementById('statsPanel');

// Formulář a seznam
const coffeeForm = document.getElementById('coffeeForm');
const coffeeList = document.getElementById('coffeeList');
const emptyState = document.getElementById('emptyState');
const emptyStateText = document.getElementById('emptyStateText');
const starRatingInput = document.getElementById('starRatingInput');
const quickTags = document.getElementById('quickTags');
const coffeeNotesInput = document.getElementById('coffeeNotes');

const modalTitle = document.getElementById('modalTitle');
const submitBtn = document.getElementById('submitBtn');
const editIndexInput = document.getElementById('editIndex');

const filterRating = document.getElementById('filterRating');
const filterRoastery = document.getElementById('filterRoastery');
const filterProcess = document.getElementById('filterProcess');
const filterVariety = document.getElementById('filterVariety');

const suggestRoasteries = document.getElementById('suggestRoasteries');
const suggestVarieties = document.getElementById('suggestVarieties');
const suggestProcesses = document.getElementById('suggestProcesses');
const suggestMethods = document.getElementById('suggestMethods');

// Načtení uloženého API klíče
function loadApiKeyState() {
    const savedKey = localStorage.getItem('gemini_api_key') || '';
    geminiApiKeyInput.value = savedKey;
    if (savedKey) {
        apiKeyStatus.innerText = 'API klíč je uložen a připraven ke skenování.';
        apiKeyStatus.style.color = '#95d5b2';
    } else {
        apiKeyStatus.innerText = 'Klíč se ukládá pouze do paměti tohoto zařízení.';
        apiKeyStatus.style.color = '';
    }
}

saveApiKeyBtn.addEventListener('click', () => {
    const key = geminiApiKeyInput.value.trim();
    if (key) {
        localStorage.setItem('gemini_api_key', key);
        apiKeyStatus.innerText = 'API klíč úspěšně uložen.';
        apiKeyStatus.style.color = '#95d5b2';
    } else {
        localStorage.removeItem('gemini_api_key');
        apiKeyStatus.innerText = 'API klíč byl odstraněn.';
        apiKeyStatus.style.color = '#f4a2a2';
    }
});

// Skenování obalu pomocí Gemini Vision API
scanBtn.addEventListener('click', () => {
    const apiKey = localStorage.getItem('gemini_api_key');
    if (!apiKey) {
        showScanStatus('Nejprve vlož Gemini API klíč v nastavení (ikona ozubeného kola vpravo nahoře).', 'error');
        return;
    }
    scanInput.click();
});

scanInput.addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    scanInput.value = '';

    const apiKey = localStorage.getItem('gemini_api_key');
    if (!apiKey) return;

    scanBtn.disabled = true;
    scanBtnText.innerText = 'Analyzuji etiketu...';
    showScanStatus('Zmenšuji fotku a čtu údaje z obalu...', 'info');

    try {
        const base64Image = await resizeAndEncodeImage(file, 1200, 0.85);
        const extracted = await extractCoffeeFromImage(base64Image, apiKey);

        if (extracted.name) document.getElementById('coffeeName').value = extracted.name;
        if (extracted.roastery) document.getElementById('coffeeRoastery').value = extracted.roastery;
        if (extracted.variety) document.getElementById('coffeeVariety').value = extracted.variety;
        if (extracted.process) document.getElementById('coffeeProcess').value = extracted.process;
        if (extracted.method) document.getElementById('coffeeMethod').value = extracted.method;
        if (extracted.price) document.getElementById('coffeePrice').value = extracted.price;
        if (extracted.notes) document.getElementById('coffeeNotes').value = extracted.notes;

        showScanStatus('Údaje z obalu byly úspěšně načteny. Zkontroluj je a doplň hodnocení.', 'success');
    } catch (err) {
        console.error(err);
        showScanStatus(`Chyba při čtení obalu: ${err.message}`, 'error');
    } finally {
        scanBtn.disabled = false;
        scanBtnText.innerText = 'Vyfotit obal kávy (AI)';
    }
});

function showScanStatus(msg, type) {
    scanStatus.innerText = msg;
    scanStatus.className = `scan-status ${type}`;
    scanStatus.style.display = 'block';
}

function resizeAndEncodeImage(file, maxDim, quality) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = (event) => {
            const img = new Image();
            img.onload = () => {
                let width = img.width;
                let height = img.height;
                if (width > maxDim || height > maxDim) {
                    if (width > height) {
                        height = Math.round((height * maxDim) / width);
                        width = maxDim;
                    } else {
                        width = Math.round((width * maxDim) / height);
                        height = maxDim;
                    }
                }
                const canvas = document.createElement('canvas');
                canvas.width = width;
                canvas.height = height;
                const ctx = canvas.getContext('2d');
                ctx.drawImage(img, 0, 0, width, height);
                const dataUrl = canvas.toDataURL('image/jpeg', quality);
                resolve(dataUrl.split(',')[1]);
            };
            img.onerror = () => reject(new Error('Nepodařilo se načíst obrázek.'));
            img.src = event.target.result;
        };
        reader.onerror = () => reject(new Error('Chyba čtení souboru.'));
        reader.readAsDataURL(file);
    });
}

async function extractCoffeeFromImage(base64Jpeg, apiKey) {
    const prompt = `Analyzuj tuto fotografii obalu výběrové kávy a extrahuj údaje do čistého JSON objektu.
Vrať POUZE validní JSON bez markdownu nebo dalšího textu s těmito klíči (pokud údaj na obalu není, nech prázdný řetězec ""):
{
  "name": "Název kávy, země původu, region nebo farma (např. Etiopie Guji nebo Kolumbie El Paraiso)",
  "roastery": "Název pražírny",
  "variety": "Odrůda kávovníku (např. Caturra, Bourbon, SL28, Geisha)",
  "process": "Metoda zpracování (např. Washed, Natural, Honey, Anaerobic)",
  "method": "Doporučená příprava, pokud je uvedena (např. Filtr, Espresso), jinak prázdné",
  "price": "Gramáž nebo cena, pokud je na obalu (např. 250g)",
  "notes": "Chuťový profil přeložený do češtiny, oddělený čárkami (např. Jasmín, broskev, mléčná čokoláda)"
}`;

    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${encodeURIComponent(apiKey)}`;
    const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            contents: [{
                parts: [
                    { text: prompt },
                    { inline_data: { mime_type: 'image/jpeg', data: base64Jpeg } }
                ]
            }],
            generationConfig: {
                response_mime_type: 'application/json'
            }
        })
    });

    if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        const msg = errData?.error?.message || `HTTP ${response.status}`;
        throw new Error(msg);
    }

    const data = await response.json();
    const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) throw new Error('Prázdná odpověď z AI.');

    const cleanJson = rawText.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
    return JSON.parse(cleanJson);
}

// Ovládání sbalitelných panelů
toggleFiltersBtn.addEventListener('click', () => {
    const isOpen = filtersPanel.classList.toggle('open');
    toggleFiltersBtn.classList.toggle('active', isOpen);
});

toggleStatsBtn.addEventListener('click', () => {
    const isOpen = statsPanel.classList.toggle('open');
    toggleStatsBtn.classList.toggle('active', isOpen);
    if (isOpen) renderCoffees();
});

// Vyhledávání a řazení
searchInput.addEventListener('input', (e) => {
    activeFilters.search = e.target.value.trim().toLowerCase();
    clearSearchBtn.style.display = activeFilters.search ? 'flex' : 'none';
    renderCoffees();
});

clearSearchBtn.addEventListener('click', () => {
    searchInput.value = '';
    activeFilters.search = '';
    clearSearchBtn.style.display = 'none';
    renderCoffees();
});

sortSelect.addEventListener('change', (e) => {
    activeFilters.sort = e.target.value;
    renderCoffees();
});

// Podrobné filtry
filterRating.addEventListener('change', (e) => { activeFilters.rating = e.target.value; renderCoffees(); });
filterRoastery.addEventListener('change', (e) => { activeFilters.roastery = e.target.value; renderCoffees(); });
filterProcess.addEventListener('change', (e) => { activeFilters.process = e.target.value; renderCoffees(); });
filterVariety.addEventListener('change', (e) => { activeFilters.variety = e.target.value; renderCoffees(); });

resetFiltersBtn.addEventListener('click', () => {
    activeFilters.rating = 'all';
    activeFilters.roastery = 'all';
    activeFilters.process = 'all';
    activeFilters.variety = 'all';
    filterRating.value = 'all';
    renderCoffees();
});

// Modální okna
openModalBtn.addEventListener('click', () => {
    resetForm();
    scanStatus.style.display = 'none';
    modalTitle.innerText = "Nová káva";
    submitBtn.innerText = "Uložit kávu";
    editIndexInput.value = "-1";
    document.getElementById('coffeeDate').value = new Date().toISOString().split('T')[0];
    modal.classList.add('open');
});

closeModalBtn.addEventListener('click', () => modal.classList.remove('open'));

openSettingsBtn.addEventListener('click', () => {
    loadApiKeyState();
    settingsModal.classList.add('open');
});
closeSettingsBtn.addEventListener('click', () => settingsModal.classList.remove('open'));

// Rychlé chuťové štítky ve formuláři
quickTags.addEventListener('click', (e) => {
    if (e.target.matches('.quick-tag')) {
        const tag = e.target.getAttribute('data-tag');
        const current = coffeeNotesInput.value.trim();
        if (!current) {
            coffeeNotesInput.value = tag;
        } else if (!current.toLowerCase().includes(tag.toLowerCase())) {
            coffeeNotesInput.value = `${current}, ${tag.toLowerCase()}`;
        }
    }
});

// EXPORT
exportBtn.addEventListener('click', () => {
    if (coffees.length === 0) {
        alert('Nemáš uložené žádné kávy k exportu.');
        return;
    }
    const headers = ['Nazev', 'Prazirna', 'Datum', 'Odruda', 'Zpracovani', 'Metoda', 'Cena', 'Hodnoceni', 'Poznamky'];
    const rows = coffees.map(c => [
        c.name || '', c.roastery || '', c.date || '', c.variety || '', c.process || '', c.method || '', c.price || '', c.rating || '', (c.notes || '').replace(/\r?\n|\r/g, " ")
    ]);
    let csvContent = headers.join(';') + '\n';
    rows.forEach(rowArray => {
        const row = rowArray.map(val => {
            let stringVal = String(val);
            if (stringVal.includes(';') || stringVal.includes('"')) {
                stringVal = stringVal.replace(/"/g, '""');
                return `"${stringVal}"`;
            }
            return stringVal;
        });
        csvContent += row.join(';') + '\n';
    });
    const BOM = '\uFEFF';
    const blob = new Blob([BOM + csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement("a");
    link.setAttribute("href", URL.createObjectURL(blob));
    link.setAttribute("download", `Kavovy_Denik_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    settingsModal.classList.remove('open');
});

// IMPORT
importBtn.addEventListener('click', () => importInput.click());
importInput.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => processCsvData(event.target.result);
    reader.readAsText(file, 'UTF-8');
    importInput.value = '';
});

function processCsvData(text) {
    try {
        const lines = text.split(/\r?\n/).map(line => line.trim()).filter(line => line.length > 0);
        if (lines.length <= 1) { alert('Soubor neobsahuje data.'); return; }
        if (lines[0].startsWith('\uFEFF')) lines[0] = lines[0].substring(1);
        let importedCount = 0;

        for (let i = 1; i < lines.length; i++) {
            let values = []; let insideQuote = false; let currentVal = '';
            for (let char of lines[i]) {
                if (char === '"') insideQuote = !insideQuote;
                else if (char === ';' && !insideQuote) { values.push(currentVal.trim()); currentVal = ''; }
                else currentVal += char;
            }
            values.push(currentVal.trim());
            if (values.length < 2 || values[0] === '') continue;
            const clean = (val) => val.replace(/^"|"$/g, '').replace(/""/g, '"');

            coffees.unshift({
                name: clean(values[0]), roastery: clean(values[1]), date: clean(values[2] || new Date().toISOString().split('T')[0]),
                variety: clean(values[3]), process: clean(values[4]), method: clean(values[5]), price: clean(values[6]),
                rating: parseInt(values[7]) || 5, notes: clean(values[8])
            });
            importedCount++;
        }
        if (importedCount > 0) {
            localStorage.setItem('coffees', JSON.stringify(coffees));
            renderCoffees();
            settingsModal.classList.remove('open');
            alert(`Úspěšně naimportováno ${importedCount} káv!`);
        }
    } catch (e) { alert('Chyba při parsování CSV.'); }
}

// Smazání všech dat (zachová API klíč)
clearAllDataBtn.addEventListener('click', () => {
    if (coffees.length === 0) return;
    if (confirm('Opravdu chceš nenávratně smazat úplně všechny záznamy káv?')) {
        coffees = [];
        expandedCardIndex = null;
        localStorage.removeItem('coffees');
        renderCoffees();
        settingsModal.classList.remove('open');
    }
});

starRatingInput.addEventListener('click', (e) => {
    if (e.target.matches('span')) {
        currentRating = parseInt(e.target.getAttribute('data-value'));
        updateFormStars(currentRating);
    }
});

function updateFormStars(rating) {
    const stars = starRatingInput.querySelectorAll('span');
    stars.forEach(star => {
        star.classList.toggle('active', parseInt(star.getAttribute('data-value')) <= rating);
    });
}

function resetForm() {
    coffeeForm.reset();
    currentRating = 5;
    updateFormStars(5);
}

function updateFilterIndicators() {
    let count = 0;
    if (activeFilters.rating !== 'all') count++;
    if (activeFilters.roastery !== 'all') count++;
    if (activeFilters.process !== 'all') count++;
    if (activeFilters.variety !== 'all') count++;

    if (count > 0) {
        activeFilterCount.innerText = count;
        activeFilterCount.style.display = 'inline-block';
        resetFiltersBtn.style.display = 'inline-block';
    } else {
        activeFilterCount.style.display = 'none';
        resetFiltersBtn.style.display = 'none';
    }
}

function rebuildUiOptions() {
    const uniqueRoasteries = new Set(); const uniqueProcesses = new Set(); const uniqueVarieties = new Set(); const uniqueMethods = new Set();
    coffees.forEach(c => {
        if (c.roastery?.trim()) uniqueRoasteries.add(c.roastery.trim());
        if (c.process?.trim()) uniqueProcesses.add(c.process.trim());
        if (c.variety?.trim()) uniqueVarieties.add(c.variety.trim());
        if (c.method?.trim()) uniqueMethods.add(c.method.trim());
    });

    suggestRoasteries.innerHTML = ''; Array.from(uniqueRoasteries).sort().forEach(v => suggestRoasteries.innerHTML += `<option value="${escapeHtml(v)}">`);
    suggestVarieties.innerHTML = ''; Array.from(uniqueVarieties).sort().forEach(v => suggestVarieties.innerHTML += `<option value="${escapeHtml(v)}">`);
    suggestProcesses.innerHTML = ''; Array.from(uniqueProcesses).sort().forEach(v => suggestProcesses.innerHTML += `<option value="${escapeHtml(v)}">`);
    suggestMethods.innerHTML = ''; Array.from(uniqueMethods).sort().forEach(v => suggestMethods.innerHTML += `<option value="${escapeHtml(v)}">`);

    if (!uniqueRoasteries.has(activeFilters.roastery)) activeFilters.roastery = 'all';
    if (!uniqueProcesses.has(activeFilters.process)) activeFilters.process = 'all';
    if (!uniqueVarieties.has(activeFilters.variety)) activeFilters.variety = 'all';

    filterRoastery.innerHTML = '<option value="all">Všechny pražírny</option>';
    Array.from(uniqueRoasteries).sort((a,b)=>a.localeCompare(b)).forEach(r => {
        filterRoastery.innerHTML += `<option value="${escapeHtml(r)}" ${activeFilters.roastery===r?'selected':''}>${escapeHtml(r)}</option>`;
    });
    filterProcess.innerHTML = '<option value="all">Všechna zpracování</option>';
    Array.from(uniqueProcesses).sort((a,b)=>a.localeCompare(b)).forEach(p => {
        filterProcess.innerHTML += `<option value="${escapeHtml(p)}" ${activeFilters.process===p?'selected':''}>${escapeHtml(p)}</option>`;
    });
    filterVariety.innerHTML = '<option value="all">Všechny odrůdy</option>';
    Array.from(uniqueVarieties).sort((a,b)=>a.localeCompare(b)).forEach(v => {
        filterVariety.innerHTML += `<option value="${escapeHtml(v)}" ${activeFilters.variety===v?'selected':''}>${escapeHtml(v)}</option>`;
    });

    updateFilterIndicators();
}

function updateStatsAndCharts(filteredCoffees) {
    document.getElementById('statCount').innerText = filteredCoffees.length;
    
    if (filteredCoffees.length === 0) {
        document.getElementById('statRating').innerText = "0.0";
        document.getElementById('statMethod').innerText = "-";
        document.getElementById('processPills').innerText = "-";
        initChart([], []);
        return;
    }

    const totalRating = filteredCoffees.reduce((sum, c) => sum + c.rating, 0);
    document.getElementById('statRating').innerText = (totalRating / filteredCoffees.length).toFixed(1);

    const methods = {}; const processes = {};
    filteredCoffees.forEach(c => {
        if (c.method) { const m = c.method.trim(); methods[m] = (methods[m] || 0) + 1; }
        if (c.process) { const p = c.process.trim(); processes[p] = (processes[p] || 0) + 1; }
    });
    
    let topMethod = "-"; let maxM = 0;
    for (let m in methods) { if (methods[m] > maxM) { maxM = methods[m]; topMethod = m; } }
    document.getElementById('statMethod').innerText = topMethod;

    const pillsBox = document.getElementById('processPills');
    pillsBox.innerHTML = '';
    const sortedProc = Object.entries(processes).sort((a,b) => b[1] - a[1]).slice(0, 3);
    if (sortedProc.length === 0) pillsBox.innerText = "-";
    sortedProc.forEach(([name, count]) => {
        pillsBox.innerHTML += `<span class="process-pill">${escapeHtml(name)} (${count}×)</span>`;
    });

    const chartData = [...filteredCoffees]
        .filter(c => c.date)
        .sort((a, b) => new Date(a.date) - new Date(b.date))
        .slice(-7);

    const labels = chartData.map(c => c.name.substring(0, 10) + (c.name.length > 10 ? '..' : ''));
    const ratings = chartData.map(c => c.rating);
    initChart(labels, ratings);
}

function initChart(labels, data) {
    const ctx = document.getElementById('coffeeChart').getContext('2d');
    if (coffeeChart) coffeeChart.destroy();

    coffeeChart = new Chart(ctx, {
        type: 'line',
        data: {
            labels: labels,
            datasets: [{
                label: 'Hodnocení',
                data: data,
                borderColor: '#ddb892',
                backgroundColor: 'rgba(221, 184, 146, 0.15)',
                borderWidth: 2.5,
                tension: 0.3,
                fill: true,
                pointBackgroundColor: '#fff',
                pointRadius: 3.5
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: { legend: { display: false } },
            scales: {
                y: { min: 1, max: 5, ticks: { stepSize: 1, color: '#b5a499', font: { size: 10 } }, grid: { color: 'rgba(230, 204, 178, 0.1)' } },
                x: { ticks: { color: '#b5a499', font: { size: 9 } }, grid: { display: false } }
            }
        }
    });
}

function formatDate(dateStr) {
    if (!dateStr) return '';
    return new Date(dateStr).toLocaleDateString('cs-CZ');
}

window.toggleCardExpand = function(originalIndex) {
    expandedCardIndex = (expandedCardIndex === originalIndex) ? null : originalIndex;
    renderCoffees();
};

function renderCoffees() {
    rebuildUiOptions();

    let filteredCoffees = coffees.filter(coffee => {
        const q = activeFilters.search;
        const matchSearch = !q || [coffee.name, coffee.roastery, coffee.variety, coffee.process, coffee.method, coffee.notes]
            .some(field => field && field.toLowerCase().includes(q));

        return matchSearch &&
               (activeFilters.rating === 'all' || coffee.rating === parseInt(activeFilters.rating)) &&
               (activeFilters.roastery === 'all' || coffee.roastery?.trim() === activeFilters.roastery) &&
               (activeFilters.process === 'all' || coffee.process?.trim() === activeFilters.process) &&
               (activeFilters.variety === 'all' || coffee.variety?.trim() === activeFilters.variety);
    });

    // Řazení
    if (activeFilters.sort === 'rating') {
        filteredCoffees.sort((a, b) => b.rating - a.rating);
    } else if (activeFilters.sort === 'alpha') {
        filteredCoffees.sort((a, b) => a.name.localeCompare(b.name, 'cs'));
    }

    updateStatsAndCharts(filteredCoffees);
    coffeeList.innerHTML = '';
    
    if (coffees.length === 0) {
        emptyState.style.display = 'block';
        emptyStateText.innerHTML = "Zatím tu není žádná káva.<br>Klepni na + a začni svou kávovou cestu!";
        return;
    } else if (filteredCoffees.length === 0) {
        emptyState.style.display = 'block';
        emptyStateText.innerHTML = "Žádná káva neodpovídá hledání. ☕";
        return;
    } else {
        emptyState.style.display = 'none';
    }

    filteredCoffees.forEach((coffee) => {
        const originalIndex = coffees.indexOf(coffee);
        const isExpanded = expandedCardIndex === originalIndex;
        const card = document.createElement('div');
        card.className = `coffee-card ${isExpanded ? 'expanded' : ''}`;
        card.onclick = () => toggleCardExpand(originalIndex);

        let starsHtml = '';
        for (let i = 1; i <= 5; i++) {
            starsHtml += `<span class="material-symbols-rounded" style="font-size:15px; ${i <= coffee.rating ? 'color:#ddb892;' : 'color:rgba(230, 204, 178, 0.15);'}">star</span>`;
        }

        card.innerHTML = `
            <div class="card-summary">
                <div class="card-main-info">
                    <div class="card-title">${escapeHtml(coffee.name)}</div>
                    <div class="card-subtitle">
                        ${coffee.roastery ? `<span class="card-roastery">${escapeHtml(coffee.roastery)}</span>` : ''}
                        ${coffee.date ? `<span class="card-date-inline">${formatDate(coffee.date)}</span>` : ''}
                    </div>
                </div>
                <div class="card-right-meta">
                    <div class="card-stars">${starsHtml}</div>
                    <span class="material-symbols-rounded expand-chevron">expand_more</span>
                </div>
            </div>

            <div class="card-expanded-body" onclick="event.stopPropagation()">
                <div class="card-details">
                    ${coffee.method ? `<div class="badge"><span class="material-symbols-rounded" style="font-size:13px">coffee_maker</span>${escapeHtml(coffee.method)}</div>` : ''}
                    ${coffee.process ? `<div class="badge"><span class="material-symbols-rounded" style="font-size:13px">hourglass_empty</span>${escapeHtml(coffee.process)}</div>` : ''}
                    ${coffee.variety ? `<div class="badge"><span class="material-symbols-rounded" style="font-size:13px">grain</span>${escapeHtml(coffee.variety)}</div>` : ''}
                    ${coffee.price ? `<div class="badge"><span class="material-symbols-rounded" style="font-size:13px">payments</span>${escapeHtml(coffee.price)}</div>` : ''}
                </div>
                ${coffee.notes ? `<div class="card-notes">${escapeHtml(coffee.notes).replace(/\n/g, '<br>')}</div>` : ''}
                <div class="card-actions-bar">
                    <button class="card-action-pill edit" onclick="openEditModal(${originalIndex})">
                        <span class="material-symbols-rounded" style="font-size: 16px">edit</span> Upravit
                    </button>
                    <button class="card-action-pill delete" onclick="deleteCoffee(${originalIndex})">
                        <span class="material-symbols-rounded" style="font-size: 16px">delete</span> Smazat
                    </button>
                </div>
            </div>
        `;
        coffeeList.appendChild(card);
    });
}

coffeeForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const coffeeData = {
        name: document.getElementById('coffeeName').value.trim(),
        roastery: document.getElementById('coffeeRoastery').value.trim(),
        date: document.getElementById('coffeeDate').value,
        variety: document.getElementById('coffeeVariety').value.trim(),
        process: document.getElementById('coffeeProcess').value.trim(),
        method: document.getElementById('coffeeMethod').value.trim(),
        price: document.getElementById('coffeePrice').value.trim(),
        rating: currentRating,
        notes: document.getElementById('coffeeNotes').value.trim()
    };

    const editIndex = parseInt(editIndexInput.value);
    if (editIndex === -1) {
        coffees.unshift(coffeeData);
        expandedCardIndex = 0;
    } else {
        coffees[editIndex] = coffeeData;
        expandedCardIndex = editIndex;
    }

    localStorage.setItem('coffees', JSON.stringify(coffees));
    renderCoffees();
    modal.classList.remove('open');
});

window.openEditModal = function(index) {
    const coffee = coffees[index];
    scanStatus.style.display = 'none';
    modalTitle.innerText = "Upravit kávu";
    submitBtn.innerText = "Uložit změny";
    editIndexInput.value = index;

    document.getElementById('coffeeName').value = coffee.name;
    document.getElementById('coffeeRoastery').value = coffee.roastery || '';
    document.getElementById('coffeeDate').value = coffee.date || '';
    document.getElementById('coffeeVariety').value = coffee.variety || '';
    document.getElementById('coffeeProcess').value = coffee.process || '';
    document.getElementById('coffeeMethod').value = coffee.method || '';
    document.getElementById('coffeePrice').value = coffee.price || '';
    
    currentRating = coffee.rating;
    updateFormStars(currentRating);
    document.getElementById('coffeeNotes').value = coffee.notes || '';
    modal.classList.add('open');
};

window.deleteCoffee = function(index) {
    if (confirm('Opravdu chceš smazat toto hodnocení?')) {
        coffees.splice(index, 1);
        if (expandedCardIndex === index) expandedCardIndex = null;
        localStorage.setItem('coffees', JSON.stringify(coffees));
        renderCoffees();
    }
};

function escapeHtml(text) {
    if (!text) return '';
    return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#039;");
}

renderCoffees();

// Registrace Service Workeru pro offline režim
if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
        navigator.serviceWorker.register('./sw.js')
            .catch(err => console.error('Chyba registrace SW:', err));
    });
}