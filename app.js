/**
 * Modul Antarmuka & Kontrol Simulasi (UI, Canvas Rendering, Animasi)
 */

(() => {
  const {
    ROWS, COLS, CELL_CLEAR, CELL_BUILDING, CELL_BUSY, CELL_CLOSED,
    LOCATIONS, BUILDINGS, keyOf, createInitialGrid, isWalkable, runBFS, runBestFirst
  } = CampusPathfinder;

  let grid = [];
  let roadMode = 'clear';
  let isPainting = false;
  let animTimer = null;
  let isPaused = false;
  let currentResult = null;
  let animIndex = 0;
  let visitedSet = new Set();
  let pathSet = new Set();

  const canvas = document.getElementById('campusCanvas');
  const ctx = canvas.getContext('2d');
  const startSel = document.getElementById('startLoc');
  const goalSel = document.getElementById('goalLoc');
  const algoSel = document.getElementById('algoSelect');
  const moveSel = document.getElementById('moveSelect');
  const speedRange = document.getElementById('speedRange');
  const speedLabel = document.getElementById('speedLabel');
  const alertBox = document.getElementById('alertBox');
  const explainPanel = document.getElementById('explainPanel');

  function populateDropdowns() {
    LOCATIONS.forEach((loc, idx) => {
      const opt1 = new Option(`${loc.name} (${loc.r + 1}, ${loc.c + 1})`, loc.id);
      const opt2 = new Option(`${loc.name} (${loc.r + 1}, ${loc.c + 1})`, loc.id);
      startSel.add(opt1);
      goalSel.add(opt2);
      if (idx === 0) startSel.value = loc.id;
      if (idx === 1) goalSel.value = loc.id;
    });
  }

  function showAlert(msg) {
    if (!msg) {
      alertBox.textContent = '';
      alertBox.classList.remove('show');
    } else {
      alertBox.textContent = msg;
      alertBox.classList.add('show');
    }
  }

  function getSelectedLocations() {
    const start = LOCATIONS.find(l => l.id === startSel.value);
    const goal = LOCATIONS.find(l => l.id === goalSel.value);
    return { start, goal };
  }

  function explainStep(res, stepData) {
    if (!stepData) return;
    const r1 = stepData.r + 1;
    const c1 = stepData.c + 1;
    const gTxt = Number.isInteger(stepData.g) ? stepData.g : stepData.g.toFixed(2);
    const hTxt = Number.isInteger(stepData.h) ? stepData.h : stepData.h.toFixed(2);
    const fTxt = Number.isInteger(stepData.f) ? stepData.f : stepData.f.toFixed(2);

    let reason = '';
    if (res.algoName === 'BFS') {
      reason = `Mengambil petak <b>(${r1}, ${c1})</b> dari urutan paling depan antrian FIFO tanpa memperhitungkan bobot jalan.`;
    } else if (res.algoName === 'Dijkstra') {
      reason = `Memilih petak <b>(${r1}, ${c1})</b> karena memiliki total biaya perjalanan sementara terkecil <span class="formula-pill">P(n) = g(n) = ${gTxt}</span>.`;
    } else if (res.algoName === 'Greedy Best-First') {
      reason = `Memilih petak <b>(${r1}, ${c1})</b> karena perkiraan jarak menuju tujuan paling kecil <span class="formula-pill">P(n) = h(n) = ${hTxt}</span>.`;
    } else {
      reason = `Memilih petak <b>(${r1}, ${c1})</b> dengan nilai prioritas gabungan terkecil <span class="formula-pill">f(n) = ${gTxt} + ${hTxt} = ${fTxt}</span>.`;
    }

    explainPanel.innerHTML = `
      <p><b>Langkah Pemeriksaan #${animIndex}</b></p>
      <p>${reason}</p>
      <p style="color:#64748b; font-size:0.78rem;">Total petak diperiksa sejauh ini: <b>${animIndex}</b> dari ${res.visitedCount} petak.</p>
    `;
  }

  function updateResultCard(res, completed) {
    if (!res) {
      document.getElementById('resAlgo').textContent = '-';
      document.getElementById('resStatus').textContent = '-';
      document.getElementById('resStatus').className = '';
      document.getElementById('resVisited').textContent = '-';
      document.getElementById('resSteps').textContent = '-';
      document.getElementById('resCost').textContent = '-';
      document.getElementById('resHeur').textContent = '-';
      return;
    }

    document.getElementById('resAlgo').textContent = res.algoName;
    document.getElementById('resVisited').textContent = `${visitedSet.size} petak`;
    document.getElementById('resHeur').textContent = res.heuristicName;

    const statusEl = document.getElementById('resStatus');
    if (!completed) {
      statusEl.textContent = 'Memeriksa peta...';
      statusEl.className = '';
      document.getElementById('resSteps').textContent = '-';
      document.getElementById('resCost').textContent = '-';
    } else if (res.found) {
      statusEl.textContent = 'Rute ditemukan';
      statusEl.className = 'status-ok';
      document.getElementById('resSteps').textContent = `${res.steps} langkah`;
      document.getElementById('resCost').textContent = Number.isInteger(res.cost) ? res.cost : res.cost.toFixed(2);
    } else {
      statusEl.textContent = 'Tidak ada rute';
      statusEl.className = 'status-fail';
      document.getElementById('resSteps').textContent = '-';
      document.getElementById('resCost').textContent = '-';
    }
  }

  function drawMap() {
    const cellW = canvas.width / COLS;
    const cellH = canvas.height / ROWS;
    const { start, goal } = getSelectedLocations();

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const x = c * cellW;
        const y = r * cellH;
        const val = grid[r][c];
        const id = keyOf(r, c);

        if (val === CELL_BUILDING) {
          ctx.fillStyle = '#334155';
        } else if (val === CELL_CLOSED) {
          ctx.fillStyle = '#991b1b';
        } else if (val === CELL_BUSY) {
          ctx.fillStyle = '#fed7aa';
        } else {
          ctx.fillStyle = '#ffffff';
        }
        ctx.fillRect(x, y, cellW, cellH);

        if (visitedSet.has(id) && val !== CELL_BUILDING && val !== CELL_CLOSED) {
          ctx.fillStyle = val === CELL_BUSY ? 'rgba(56, 189, 248, 0.45)' : 'rgba(186, 230, 253, 0.85)';
          ctx.fillRect(x, y, cellW, cellH);
        }

        if (pathSet.has(id)) {
          ctx.fillStyle = '#facc15';
          ctx.fillRect(x + 2, y + 2, cellW - 4, cellH - 4);
        }

        ctx.strokeStyle = val === CELL_BUILDING ? '#475569' : '#cbd5e1';
        ctx.lineWidth = 1;
        ctx.strokeRect(x, y, cellW, cellH);

        if (val === CELL_CLOSED) {
          ctx.strokeStyle = '#fecaca';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(x + 8, y + 8);
          ctx.lineTo(x + cellW - 8, y + cellH - 8);
          ctx.moveTo(x + cellW - 8, y + 8);
          ctx.lineTo(x + 8, y + cellH - 8);
          ctx.stroke();
        }
      }
    }

    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const b of BUILDINGS) {
      const cx = ((b.c1 + b.c2 + 1) / 2) * cellW;
      const cy = ((b.r1 + b.r2 + 1) / 2) * cellH;
      ctx.fillText(b.label, cx, cy);
    }

    if (pathSet.size > 1 && currentResult && currentResult.path.length > 1) {
      ctx.strokeStyle = '#1e3a5f';
      ctx.lineWidth = 3;
      ctx.beginPath();
      currentResult.path.forEach((pt, idx) => {
        const px = (pt.c + 0.5) * cellW;
        const py = (pt.r + 0.5) * cellH;
        if (idx === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.stroke();
    }

    for (const loc of LOCATIONS) {
      const x = loc.c * cellW;
      const y = loc.r * cellH;
      const isStart = start && loc.id === start.id;
      const isGoal = goal && loc.id === goal.id;

      if (isStart || isGoal) {
        ctx.fillStyle = isStart ? '#16a34a' : '#dc2626';
        ctx.fillRect(x + 3, y + 3, cellW - 6, cellH - 6);
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 11px sans-serif';
        ctx.fillText(isStart ? 'AWAL' : 'TUJUAN', x + cellW / 2, y + cellH / 2);
      } else {
        ctx.fillStyle = '#1e293b';
        ctx.beginPath();
        ctx.arc(x + cellW / 2, y + cellH / 2, 5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function stopAnimation() {
    if (animTimer) {
      clearInterval(animTimer);
      animTimer = null;
    }
    isPaused = false;
    document.getElementById('btnPause').textContent = 'Jeda';
  }

  function clearSearchState() {
    stopAnimation();
    currentResult = null;
    animIndex = 0;
    visitedSet = new Set();
    pathSet = new Set();
    updateResultCard(null, false);
  }

  function stepAnimation() {
    if (!currentResult || isPaused) return;
    if (animIndex < currentResult.order.length) {
      const item = currentResult.order[animIndex++];
      visitedSet.add(keyOf(item.r, item.c));
      updateResultCard(currentResult, false);
      explainStep(currentResult, item);
      drawMap();
    } else {
      stopAnimation();
      currentResult.path.forEach(pt => pathSet.add(keyOf(pt.r, pt.c)));
      updateResultCard(currentResult, true);
      drawMap();

      if (currentResult.found) {
        const cTxt = Number.isInteger(currentResult.cost) ? currentResult.cost : currentResult.cost.toFixed(2);
        explainPanel.innerHTML = `
          <p><b>Pencarian Selesai (${currentResult.algoName})</b></p>
          <p>Rute berhasil disusun melalui pelacakan <i>parent</i> dari tujuan kembali ke lokasi awal dengan total <b>${currentResult.steps} langkah</b> dan biaya perjalanan <b>${cTxt}</b>.</p>
          <p style="color:#64748b; font-size:0.78rem;">Total petak yang diperiksa: ${currentResult.visitedCount} petak.</p>
        `;
      } else {
        showAlert('Tidak ditemukan rute menuju lokasi tujuan karena jalur terhalang.');
        explainPanel.innerHTML = `
          <p><b>Tidak Ada Rute (${currentResult.algoName})</b></p>
          <p>Seluruh ${currentResult.visitedCount} petak yang dapat dijangkau telah diperiksa, namun lokasi tujuan tertutup atau tidak terhubung.</p>
        `;
      }
    }
  }

  function startSearch() {
    clearSearchState();
    showAlert('');

    const { start, goal } = getSelectedLocations();
    if (!start || !goal) return;
    if (start.id === goal.id) {
      showAlert('Lokasi awal dan lokasi tujuan tidak boleh sama.');
      return;
    }
    if (!isWalkable(grid, start.r, start.c) || !isWalkable(grid, goal.r, goal.c)) {
      showAlert('Pintu lokasi awal atau tujuan sedang ditutup. Buka terlebih dahulu.');
      return;
    }

    const algo = algoSel.value;
    const isDiag = moveSel.value === '8';

    currentResult = algo === 'bfs'
      ? runBFS(grid, start, goal, isDiag)
      : runBestFirst(algo, grid, start, goal, isDiag);

    const speed = parseInt(speedRange.value, 10);
    const intervalMs = Math.max(12, 160 - Math.round(speed * 1.45));
    animTimer = setInterval(stepAnimation, intervalMs);
  }

  function getCellFromPointer(evt) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    const x = (evt.clientX - rect.left) * scaleX;
    const y = (evt.clientY - rect.top) * scaleY;
    return {
      r: Math.floor(y / (canvas.height / ROWS)),
      c: Math.floor(x / (canvas.width / COLS))
    };
  }

  function paintRoad(r, c) {
    if (r < 0 || c < 0 || r >= ROWS || c >= COLS) return;
    if (grid[r][c] === CELL_BUILDING) return;

    const { start, goal } = getSelectedLocations();
    if (roadMode === 'closed' && ((start && start.r === r && start.c === c) || (goal && goal.r === r && goal.c === c))) {
      showAlert('Petak pintu lokasi awal/tujuan aktif tidak disarankan ditutup langsung.');
    }

    grid[r][c] = roadMode === 'busy' ? CELL_BUSY : roadMode === 'closed' ? CELL_CLOSED : CELL_CLEAR;
    clearSearchState();
    drawMap();
  }

  document.querySelectorAll('.btn-mode').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.btn-mode').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      roadMode = btn.dataset.road;
    });
  });

  speedRange.addEventListener('input', () => {
    const v = parseInt(speedRange.value, 10);
    speedLabel.textContent = v < 35 ? 'Lambat' : v < 75 ? 'Sedang' : 'Cepat';
  });

  canvas.addEventListener('pointerdown', (e) => {
    isPainting = true;
    const { r, c } = getCellFromPointer(e);
    paintRoad(r, c);
  });

  canvas.addEventListener('pointermove', (e) => {
    const { r, c } = getCellFromPointer(e);
    if (r >= 0 && c >= 0 && r < ROWS && c < COLS) {
      const jenis = grid[r][c] === CELL_BUILDING ? 'Gedung'
        : grid[r][c] === CELL_CLOSED ? 'Ditutup'
        : grid[r][c] === CELL_BUSY ? 'Ramai (biaya 5)' : 'Lancar (biaya 1)';
      document.getElementById('coordInfo').textContent = `Baris ${r + 1}, Kolom ${c + 1} — ${jenis}`;
    }
    if (isPainting) paintRoad(r, c);
  });

  window.addEventListener('pointerup', () => {
    isPainting = false;
  });

  [startSel, goalSel, algoSel, moveSel].forEach(el => {
    el.addEventListener('change', () => {
      clearSearchState();
      showAlert('');
      drawMap();
    });
  });

  document.getElementById('btnRun').addEventListener('click', startSearch);

  document.getElementById('btnPause').addEventListener('click', () => {
    if (!currentResult || !animTimer) return;
    isPaused = !isPaused;
    document.getElementById('btnPause').textContent = isPaused ? 'Lanjut' : 'Jeda';
  });

  document.getElementById('btnReplay').addEventListener('click', startSearch);

  document.getElementById('btnResetMap').addEventListener('click', () => {
    clearSearchState();
    showAlert('');
    grid = createInitialGrid();
    explainPanel.innerHTML = '<p>Peta dikembalikan ke kondisi awal (jalan ramai di persimpangan Lab Komputer dan Kantin).</p>';
    drawMap();
  });

  populateDropdowns();
  grid = createInitialGrid();
  drawMap();
})();
