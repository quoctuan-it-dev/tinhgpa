const LEVELS = [
  [4.0, 1.0, "D"],
  [5.0, 1.5, "D+"],
  [5.5, 2.0, "C"],
  [6.5, 2.5, "C+"],
  [7.0, 3.0, "B"],
  [8.0, 3.5, "B+"],
  [8.5, 4.0, "A"],
  [9.0, 4.0, "A+"],
];

const FIELD_LABELS = ["Tự học", "Giữa kỳ", "Cuối kỳ"];

let rows = [];

function $(id) {
  return document.getElementById(id);
}

function escapeHtml(text) {
  const map = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" };
  return String(text).replace(/[&<>"]/g, (c) => map[c]);
}

function formatNumber(n, digits = 2) {
  return n.toLocaleString("vi-VN", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

function toNumber(text) {
  if (text === "" || text == null) {
    return null;
  }
  const n = parseFloat(text);
  return isNaN(n) ? null : n;
}

function convertScore(score) {
  for (let i = LEVELS.length - 1; i >= 0; i--) {
    if (score >= LEVELS[i][0]) {
      return [LEVELS[i][2], LEVELS[i][1]];
    }
  }
  return ["F", 0];
}

const RANKS = [
  ["Xuất sắc", 3.6, 9.0],
  ["Giỏi", 3.2, 8.0],
  ["Khá", 2.5, 7.0],
  ["Trung bình", 2.0, 5.0],
  ["Yếu", 1.0, 4.0],
  ["Kém", 0, 0],
];

function rankIndex(gpa, scale) {
  const column = scale === 4 ? 1 : 2;
  const rounded = Math.round(gpa * 100) / 100;
  return RANKS.findIndex((r) => rounded >= r[column]);
}

function showRankTable(now4, now10) {
  $("rankBody").innerHTML = RANKS.map((r, i) => {
    const range = (column) => {
      const min = r[column];
      if (i === 0) {
        return formatNumber(min, 1) + " – " + formatNumber(column === 1 ? 4 : 10, 1);
      }
      if (i === RANKS.length - 1) {
        return "Dưới " + formatNumber(RANKS[i - 1][column], 1);
      }
      return formatNumber(min, 1) + " – cận " + formatNumber(RANKS[i - 1][column], 1);
    };

    return `
      <tr>
        <td>${r[0]}</td>
        <td><span${i === now4 ? ' class="now"' : ""}>${range(1)}</span></td>
        <td><span${i === now10 ? ' class="now"' : ""}>${range(2)}</span></td>
      </tr>`;
  }).join("");
}

function makeRow(hk, name, credits, total) {
  return {
    hk: hk,
    name: name,
    tc: credits,
    tu: "",
    gk: "",
    ck: "",
    t: total == null ? "" : total,
    p: false,
  };
}

function saveData() {
  const data = {
    rows: rows,
    w: [$("w1").value, $("w2").value, $("w3").value],
    tg: $("tg").value,
    tt: $("tt").value,
  };

  try {
    localStorage.setItem("gpa-v2", JSON.stringify(data));
  } catch (e) {
  }
}

function loadData() {
  try {
    const saved = JSON.parse(localStorage.getItem("gpa-v2") || "null");

    if (saved && Array.isArray(saved.rows)) {
      rows = saved.rows;

      if (saved.w) {
        $("w1").value = saved.w[0];
        $("w2").value = saved.w[1];
        $("w3").value = saved.w[2];
      }
      if (saved.tg) {
        $("tg").value = saved.tg;
      }
      if (saved.tt) {
        $("tt").value = saved.tt;
      }
      return;
    }
  } catch (e) {
  }

  rows = [];
}

function scoreCell(row, i, field) {
  return `
    <td>
      <input type="number" min="0" max="10" step="0.1"
             id="${field}${i}" data-i="${i}" data-f="${field}"
             value="${escapeHtml(row[field])}" inputmode="decimal"
             aria-label="${field}">
    </td>`;
}

function semesterOptions(selected) {
  let html = "";
  for (let k = 1; k <= 8; k++) {
    html += `<option value="${k}"${k == selected ? " selected" : ""}>${k}</option>`;
  }
  return html;
}

function buildRow(row, i) {
  return `
    <tr id="r${i}">
      <td>
        <select data-i="${i}" data-f="hk" aria-label="Học kỳ">${semesterOptions(row.hk)}</select>
      </td>
      <td>
        <input type="text" data-i="${i}" data-f="name"
               value="${escapeHtml(row.name)}" placeholder="Tên môn" aria-label="Tên môn">
      </td>
      <td>
        <input type="number" min="0" step="1" data-i="${i}" data-f="tc"
               value="${escapeHtml(row.tc)}" inputmode="numeric" aria-label="Tín chỉ">
      </td>
      ${scoreCell(row, i, "tu")}
      ${scoreCell(row, i, "gk")}
      ${scoreCell(row, i, "ck")}
      ${scoreCell(row, i, "t")}
      <td class="res" id="cv${i}"></td>
      <td>
        <input type="checkbox" data-i="${i}" data-f="p"${row.p ? " checked" : ""}
               aria-label="Không tính GPA">
      </td>
      <td>
        <button class="x" type="button" data-del="${i}" aria-label="Xóa môn">Xóa</button>
      </td>
    </tr>`;
}

function buildTable() {
  if (rows.length === 0) {
    $("body").innerHTML =
      '<tr><td colspan="10" class="muted">Chưa có môn nào. Bấm Thêm môn để bắt đầu.</td></tr>';
  } else {
    $("body").innerHTML = rows.map(buildRow).join("");
  }
  update();
}

function readWeights() {
  return [
    Number($("w1").value) || 0,
    Number($("w2").value) || 0,
    Number($("w3").value) || 0,
  ];
}

function calcAutoTotal(parts, weights, weightSum) {
  const complete = parts.every((p) => p != null);

  if (!complete || weightSum <= 0) {
    return null;
  }

  const sum =
    parts[0] * weights[0] +
    parts[1] * weights[1] +
    parts[2] * weights[2];

  return Math.round((sum / weightSum) * 10) / 10;
}

function calcAllRows(weights, weightSum) {
  const result = {
    credits: 0,
    sum10: 0,
    sum4: 0,
    pendingCredits: 0,
    pending: [],
    semesters: {},
  };

  rows.forEach((row, i) => {
    const credits = parseFloat(row.tc) > 0 ? parseFloat(row.tc) : 0;
    const tr = $("r" + i);
    const resultCell = $("cv" + i);

    const parts = [toNumber(row.tu), toNumber(row.gk), toNumber(row.ck)];
    const typedTotal = toNumber(row.t);
    const autoTotal = calcAutoTotal(parts, weights, weightSum);

    $("t" + i).placeholder = autoTotal != null ? formatNumber(autoTotal, 1) : "";

    const total = typedTotal != null ? typedTotal : autoTotal;

    tr.classList.remove("off", "pend");
    resultCell.classList.remove("need");

    if (row.p) {
      tr.classList.add("off");
      resultCell.textContent = "Không tính GPA";
      return;
    }

    if (total != null && total >= 0 && total <= 10) {
      const converted = convertScore(total);
      const letter = converted[0];
      const point4 = converted[1];

      resultCell.textContent =
        formatNumber(total, 1) + " (" + letter + ", " + formatNumber(point4, 1) + ")";

      if (credits > 0) {
        result.credits += credits;
        result.sum10 += total * credits;
        result.sum4 += point4 * credits;
        addToSemester(result.semesters, row.hk, credits, total, point4);
      }
      return;
    }

    tr.classList.add("pend");
    resultCell.classList.add("need");
    resultCell.textContent = "Chưa đủ điểm";

    if (credits > 0) {
      result.pending.push({ index: i, credits: credits, parts: parts });
      result.pendingCredits += credits;
    }
  });

  return result;
}

function addToSemester(semesters, hk, credits, total, point4) {
  if (!semesters[hk]) {
    semesters[hk] = { credits: 0, sum10: 0, sum4: 0 };
  }
  semesters[hk].credits += credits;
  semesters[hk].sum10 += total * credits;
  semesters[hk].sum4 += point4 * credits;
}

function showCurrentGpa(result) {
  const gpa4 = result.credits ? result.sum4 / result.credits : 0;
  const gpa10 = result.credits ? result.sum10 / result.credits : 0;

  $("g4").textContent = formatNumber(gpa4);
  $("g10").textContent = formatNumber(gpa10);
  $("tc").textContent = result.credits;

  const now4 = result.credits ? rankIndex(gpa4, 4) : -1;
  const now10 = result.credits ? rankIndex(gpa10, 10) : -1;
  $("rk").textContent = now4 < 0 ? "–" : RANKS[now4][0];
  $("rk10").textContent = now10 < 0 ? "–" : RANKS[now10][0];
  showRankTable(now4, now10);

  $("barFill").style.width = Math.min(gpa4 / 4, 1) * 100 + "%";
  document.querySelector(".score").style.setProperty("--p", Math.min(gpa4 / 4, 1) * 100 + "%");

  const target = parseFloat($("tg").value);
  const hasTarget = !isNaN(target) && target > 0 && target <= 4;
  const mark = $("barMark");

  if (hasTarget) {
    mark.style.display = "block";
    mark.style.left = (target / 4) * 100 + "%";
  } else {
    mark.style.display = "none";
  }

  if (!hasTarget || !result.credits) {
    $("gap").textContent = "–";
  } else if (gpa4 >= target) {
    $("gap").textContent = "Đã đạt";
  } else {
    $("gap").textContent = formatNumber(target - gpa4);
  }
}

function showSemesters(semesters) {
  const keys = Object.keys(semesters).sort((a, b) => a - b);

  if (keys.length === 0) {
    $("semBody").innerHTML =
      '<tr><td colspan="4" class="muted">Chưa có môn nào đủ điểm.</td></tr>';
    return;
  }

  $("semBody").innerHTML = keys
    .map((hk) => {
      const s = semesters[hk];
      return `
        <tr>
          <td>HK${hk}</td>
          <td>${s.credits}</td>
          <td>${formatNumber(s.sum10 / s.credits)}</td>
          <td>${formatNumber(s.sum4 / s.credits)}</td>
        </tr>`;
    })
    .join("");
}

function choosePlan(neededPoints, remaining, neededAvg) {
  let low = LEVELS[0];
  let high = LEVELS[0];
  let highCredits = 0;

  if (neededAvg > LEVELS[0][1]) {
    for (let j = 0; j < LEVELS.length - 1; j++) {
      if (neededAvg <= LEVELS[j + 1][1] + 1e-9) {
        low = LEVELS[j];
        high = LEVELS[j + 1];
        break;
      }
    }

    const gap = high[1] - low[1];
    highCredits = Math.ceil((neededPoints - low[1] * remaining) / gap - 1e-9);
    highCredits = Math.max(0, highCredits);
  }

  return { low: low, high: high, highCredits: highCredits };
}

function describeMissingParts(course, minScore, weights, weightSum) {
  const missing = [0, 1, 2].filter((j) => course.parts[j] == null);
  const everythingMissing = missing.length === 3;

  if (missing.length === 0 || everythingMissing) {
    return "";
  }

  let missingWeight = 0;
  let knownSum = 0;

  missing.forEach((j) => {
    missingWeight += weights[j];
  });
  [0, 1, 2].forEach((j) => {
    if (course.parts[j] != null) {
      knownSum += course.parts[j] * weights[j];
    }
  });

  if (missingWeight <= 0) {
    return "";
  }

  const x = ((minScore - 0.05) * weightSum - knownSum) / missingWeight;

  if (x > 10) {
    return ". Không đủ điểm còn lại để đạt mức này";
  }
  if (x <= 0) {
    return ". Đã đủ mức này";
  }

  const rounded = formatNumber(Math.ceil(x * 10) / 10, 1);

  if (missing.length === 1) {
    return ". " + FIELD_LABELS[missing[0]] + " cần từ " + rounded;
  }
  return ". Phần còn lại cần trung bình từ " + rounded;
}

function fillPendingRows(result, plan, remaining, weights, weightSum) {
  const share = plan.highCredits / remaining;
  const pendingHighCredits = Math.ceil(share * result.pendingCredits - 1e-9);
  let assigned = 0;

  const sorted = result.pending.slice().sort((a, b) => b.credits - a.credits);

  sorted.forEach((course) => {
    let level = plan.low;

    if (assigned < pendingHighCredits && plan.high !== plan.low) {
      level = plan.high;
      assigned += course.credits;
    }

    const minScore = level[0];
    const text =
      "Cần tổng kết từ " + formatNumber(minScore, 1) + " (" + level[2] + ")" +
      describeMissingParts(course, minScore, weights, weightSum);

    $("cv" + course.index).textContent = text;
  });
}

function showGoalMessage(html) {
  $("goal").innerHTML = html;
}

function planGoal(weights, weightSum, result) {
  const target = parseFloat($("tg").value);
  const totalCredits = parseFloat($("tt").value);

  if (isNaN(target) || isNaN(totalCredits) || !result.credits) {
    showGoalMessage(
      '<p class="out muted">Nhập các môn đã học, GPA mục tiêu và tổng tín chỉ để xem kế hoạch.</p>'
    );
    return;
  }

  const currentGpa = result.sum4 / result.credits;
  const remaining = Math.max(totalCredits - result.credits, result.pendingCredits);

  if (remaining <= 0) {
    const reached = currentGpa >= target ? "đã đạt" : "chưa đạt";
    showGoalMessage(
      `<p class="out">Bạn đã nhập đủ tín chỉ. GPA là <strong>${formatNumber(currentGpa)}</strong>, ${reached} mục tiêu ${formatNumber(target)}.</p>`
    );
    return;
  }

  const neededPoints = target * (result.credits + remaining) - result.sum4;
  const neededAvg = neededPoints / remaining;

  const intro =
    `<p class="out">Còn <strong>${remaining}</strong> tín chỉ (${result.pendingCredits} tín chỉ đã có trong bảng). ` +
    `Các môn còn lại cần trung bình <strong>${formatNumber(Math.max(neededAvg, 0))}</strong> (hệ 4).</p>`;

  if (neededAvg > 4 + 1e-9) {
    result.pending.forEach((course) => {
      $("cv" + course.index).textContent = "Không đủ để đạt mục tiêu";
    });
    showGoalMessage(
      intro +
      `<p class="out warn">Không thể đạt ${formatNumber(target)}, vì cần trung bình hơn 4,00. Bạn thử hạ mục tiêu hoặc thêm môn cải thiện.</p>`
    );
    return;
  }

  const plan = choosePlan(neededPoints, remaining, neededAvg);
  fillPendingRows(result, plan, remaining, weights, weightSum);

  let summary;
  if (plan.high === plan.low) {
    summary = `Mọi môn còn lại đạt từ <strong>${formatNumber(plan.low[0], 1)} (${plan.low[2]})</strong> là đủ.`;
  } else {
    summary =
      `Mọi môn còn lại đạt tối thiểu <strong>${formatNumber(plan.low[0], 1)} (${plan.low[2]})</strong>, ` +
      `và khoảng <strong>${plan.highCredits}</strong> tín chỉ đạt từ ` +
      `<strong>${formatNumber(plan.high[0], 1)} (${plan.high[2]})</strong>.`;
  }

  const unlisted = remaining - result.pendingCredits;
  if (unlisted > 0) {
    summary += ` ${unlisted} tín chỉ chưa có trong bảng được giả định đạt cùng mức.`;
  }

  showGoalMessage(intro + `<p class="out">${summary}</p>`);
}

function update() {
  const weights = readWeights();
  const weightSum = weights[0] + weights[1] + weights[2];

  $("wsum").textContent =
    weightSum === 100 ? "" : "Tổng tỉ lệ đang là " + weightSum + "%, bạn nên để đúng 100%.";

  const result = calcAllRows(weights, weightSum);

  showCurrentGpa(result);
  showSemesters(result.semesters);
  planGoal(weights, weightSum, result);
}

document.addEventListener("input", (e) => {
  const el = e.target;

  if (["tg", "tt", "w1", "w2", "w3"].includes(el.id)) {
    update();
    saveData();
    return;
  }

  if (el.dataset.i == null) {
    return;
  }

  const value = el.type === "checkbox" ? el.checked : el.value;
  rows[el.dataset.i][el.dataset.f] = value;

  update();
  saveData();
});

document.addEventListener("click", (e) => {
  const el = e.target;

  if (el.dataset.del != null) {
    rows.splice(Number(el.dataset.del), 1);
    buildTable();
    saveData();
  }

  if (el.id === "add") {
    const lastSemester = rows.length ? rows[rows.length - 1].hk : 1;
    rows.push(makeRow(lastSemester, "", 3, null));
    buildTable();
    saveData();

    const nameInput = document.querySelector("#r" + (rows.length - 1) + " input[type=text]");
    if (nameInput) {
      nameInput.focus();
    }
  }

  if (el.id === "clear") {
    rows = [];
    buildTable();
    saveData();
  }
});

loadData();
buildTable();
