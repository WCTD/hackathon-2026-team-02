function getPreparationBuffer() {
  try {
    const saved = localStorage.getItem("EcoPortionPrepBuffer");
    const value = Number(saved);
    return saved !== null && Number.isInteger(value) && value >= 0 && value <= 25 ? value : 5;
  } catch {
    return 5;
  }
}

function getTypicalLunchCount() {
  try {
    const attendance = Number(localStorage.getItem("EcoPortionDailyAttendance"));
    const participation = Number(localStorage.getItem("EcoPortionLunchParticipation"));
    if (!Number.isInteger(attendance) || attendance < 1 || !Number.isInteger(participation) || participation < 1 || participation > 100) return "";
    return Math.max(1, Math.round(attendance * participation / 100));
  } catch {
    return "";
  }
}

function getSchoolName() {
  try {
    return localStorage.getItem("EcoPortionSchoolName") || "";
  } catch {
    return "";
  }
}

function getSavedSetting(key) {
  try {
    return localStorage.getItem(key) || "";
  } catch {
    return "";
  }
}

function getSchoolLogKey(schoolName = getSchoolName()) {
  return schoolName.trim().toLowerCase() === "argyle high school" ? "argyle" : schoolName.trim();
}

function isRecordedMeal(record) {
  return record && !record.planned && Number.isFinite(Number(record.prepared)) && Number.isFinite(Number(record.leftover));
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[character]);
}

const form = document.getElementById("wasteForm");

if (form) {
  form.addEventListener("submit", function (event) {
    event.preventDefault();

    const preparedInput = document.getElementById("prepared");
    const foodNameInput = document.getElementById("foodName");
    const foodName = foodNameInput.value.trim();
    const leftoverInput = document.getElementById("leftover");
    const prepared = Number(preparedInput.value);
    const leftover = Number(leftoverInput.value);
    const result = document.getElementById("result");

    const isValid =
      foodName !== "" &&
      preparedInput.value !== "" &&
      leftoverInput.value !== "" &&
      Number.isInteger(prepared) &&
      Number.isInteger(leftover) &&
      prepared > 0 &&
      leftover >= 0 &&
      leftover <= prepared;

    if (!isValid) {
      result.textContent = "Please enter a food name and valid whole numbers. Leftovers cannot exceed meals prepared.";
      return;
    }

    // Waste rate = (meals left over / meals prepared) × 100
    const wasteRate = (leftover / prepared) * 100;
    const used = prepared - leftover;

    document.getElementById("preparedStat").textContent = prepared;
    document.getElementById("leftoverStat").textContent = leftover;
    document.getElementById("wasteStat").textContent = wasteRate.toFixed(1) + "%";

    result.textContent =
      `${foodName}: ${used} meals were used and ${leftover} were left over. ` +
      `Your waste rate is ${wasteRate.toFixed(1)}%.`;
  });
}

const dashboardSchoolName = document.getElementById("dashboardSchoolName");
if (dashboardSchoolName) {
  const schoolName = getSchoolName();
  dashboardSchoolName.textContent = schoolName || "Set up your school in Settings to begin.";

  const preparedStat = document.getElementById("preparedStat");
  const leftoverStat = document.getElementById("leftoverStat");
  const wasteStat = document.getElementById("wasteStat");
  const statistics = document.querySelector(".statistics");
  const mealAction = document.querySelector(".tracker");
  const schoolLink = document.querySelector(".dashboard-school .settings");
  if (!schoolName) {
    statistics.style.display = "none";
    mealAction.style.display = "none";
    schoolLink.textContent = "Set up your school";
  } else {
    statistics.style.display = "";
    mealAction.style.display = "";
    schoolLink.textContent = "Edit school details";
    let records = [];
    try {
      const saved = JSON.parse(localStorage.getItem(`EcoPortionLogs-${getSchoolLogKey(schoolName)}`) || "[]");
      if (Array.isArray(saved)) records = saved.filter(isRecordedMeal);
    } catch {}

    const totals = records.reduce((result, record) => {
      result.prepared += Number(record.prepared) || 0;
      result.leftover += Number(record.leftover) || 0;
      return result;
    }, { prepared: 0, leftover: 0 });
    preparedStat.textContent = totals.prepared.toLocaleString();
    leftoverStat.textContent = totals.leftover.toLocaleString();
    wasteStat.textContent = `${totals.prepared ? ((totals.leftover / totals.prepared) * 100).toFixed(1) : 0}%`;
  }
}

const todayMealList = document.getElementById("todayMealList");
if (todayMealList) {
  const todayHeading = document.getElementById("todayDate");
  const now = new Date();
  const todayKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  const schoolName = getSchoolName();
  todayHeading.textContent = now.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" });

  function readDashboardRecords() {
    try {
      const saved = JSON.parse(localStorage.getItem(`EcoPortionLogs-${getSchoolLogKey(schoolName)}`) || "[]");
      return Array.isArray(saved) ? saved : [];
    } catch {
      return [];
    }
  }

  function renderTodayMeals() {
    todayMealList.replaceChildren();
    if (!schoolName) {
      todayMealList.innerHTML = 'Set up your school in <a href="settings.html">Settings</a> to see today’s plan.';
      return;
    }

    const meals = new Map();
    readDashboardRecords()
      .filter((record) => record.date === todayKey && (record.planned || isRecordedMeal(record)))
      .forEach((record) => {
        const key = String(record.food || "").trim().toLowerCase();
        const previous = meals.get(key);
        if (key && (!previous || (previous.planned && !record.planned))) meals.set(key, record);
      });

    const records = [...meals.values()].sort((a, b) => String(a.food).localeCompare(String(b.food)));
    if (!records.length) {
      todayMealList.innerHTML = 'No lunch plan saved for today yet. <a href="forecast.html">Make a weekly forecast</a>.';
      return;
    }

    todayMealList.innerHTML = records.map((record) => {
      const food = escapeHtml(record.food);
      const prepared = Number(record.prepared);
      const detail = isRecordedMeal(record)
        ? `<p class="today-meal-saved">${Number(record.leftover).toLocaleString()} servings left over — logged</p>`
        : `<form class="today-log-form" data-food="${food}"><label>Servings left over<input type="number" min="0" max="${prepared}" step="1" required aria-label="${food} servings left over"></label><button type="submit">Save leftovers</button></form>`;
      return `<article class="today-meal"><h3>${food}</h3><p>${prepared.toLocaleString()} servings planned</p>${detail}</article>`;
    }).join("");
  }

  todayMealList.addEventListener("submit", (event) => {
    const form = event.target.closest(".today-log-form");
    if (!form) return;
    event.preventDefault();
    const leftover = Number(form.querySelector("input").value);
    const updated = readDashboardRecords();
    const matchIndex = updated.findIndex((record) => record.date === todayKey && record.planned && String(record.food || "").toLowerCase() === form.dataset.food.toLowerCase());
    if (!Number.isInteger(leftover) || matchIndex < 0 || leftover < 0 || leftover > Number(updated[matchIndex].prepared)) return;
    const planned = updated[matchIndex];
    updated[matchIndex] = { date: todayKey, food: planned.food, prepared: Number(planned.prepared), leftover };
    try {
      localStorage.setItem(`EcoPortionLogs-${getSchoolLogKey(schoolName)}`, JSON.stringify(updated));
      window.location.reload();
    } catch {
      form.insertAdjacentText("beforeend", " Could not save. Try again.");
    }
  });

  renderTodayMeals();
}

const forecastForm = document.getElementById("forecastForm");

if (forecastForm) {
  const dateInput = document.getElementById("forecastDate");
  const menuItems = document.getElementById("menuItems");
  const addMenuItemButton = document.getElementById("addMenuItem");
  const schoolInput = document.getElementById("school");
  let schoolName = getSchoolName();
  const schoolHeading = document.getElementById("forecastSchoolName");
  const forecastButton = forecastForm.querySelector('button[type="submit"]');
  const forecastContainer = document.getElementById("forecast-container");
  const saveWeekButton = document.getElementById("saveWeekPlan");
  const weekPlanMessage = document.getElementById("weekPlanMessage");
  let predictionsForWeek = [];
  function refreshSchoolName() {
    schoolName = getSchoolName();
    schoolInput.value = schoolName;
    schoolHeading.textContent = schoolName || "Set up your school in Settings to begin.";
    forecastButton.disabled = !schoolName;
    if (!schoolName) {
      forecastContainer.textContent = "Add your school name in Settings before making a forecast.";
    } else if (forecastContainer.textContent.startsWith("Add your school name in Settings")) {
      forecastContainer.innerHTML = '<p class="forecast-placeholder">Your forecast will appear here.</p>';
    }
  }
  refreshSchoolName();
  window.addEventListener("pageshow", refreshSchoolName);
  window.addEventListener("storage", (event) => {
    if (event.key === "EcoPortionSchoolName") refreshSchoolName();
  });
  menuItems.querySelectorAll(".past-demand").forEach((input) => { input.required = false; });
  const initialDemandLabel = menuItems.querySelector('label[for="pastDemand1"]');
  if (initialDemandLabel) initialDemandLabel.textContent = "Past servings used (optional)";
  const initialHistoryHelp = menuItems.querySelector(".menu-item-input small");
  if (initialHistoryHelp) {
    initialHistoryHelp.textContent = "Enter up to 7 days of servings used, oldest to newest. Leave blank to use saved records; if none exist, EcoPortion uses your typical lunch count as a first-week estimate.";
  }

  if (dateInput) {
    const today = new Date();
    const monday = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    monday.setDate(monday.getDate() + ((8 - monday.getDay()) % 7 || 7));
    dateInput.value = `${monday.getFullYear()}-${String(monday.getMonth() + 1).padStart(2, "0")}-${String(monday.getDate()).padStart(2, "0")}`;
  }
  const expectedLunchesInput = document.getElementById("expectedStudents");
  const typicalLunchCount = getTypicalLunchCount();
  if (typicalLunchCount) expectedLunchesInput.value = typicalLunchCount;

  let menuItemCount = 1;

  addMenuItemButton.addEventListener("click", function () {
    menuItemCount += 1;

    const fieldset = document.createElement("fieldset");
    fieldset.className = "menu-item-input";

    const legend = document.createElement("legend");
    legend.textContent = `Menu item ${menuItemCount}`;

    const dayLabel = document.createElement("label");
    dayLabel.htmlFor = `mealDay${menuItemCount}`;
    dayLabel.textContent = "Day";

    const daySelect = document.createElement("select");
    daySelect.id = `mealDay${menuItemCount}`;
    daySelect.className = "meal-day";
    ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"].forEach((day, index) => {
      const option = document.createElement("option");
      option.value = index;
      option.textContent = day;
      daySelect.appendChild(option);
    });

    const mealLabel = document.createElement("label");
    mealLabel.htmlFor = `mealName${menuItemCount}`;
    mealLabel.textContent = "Meal or menu item";

    const mealInput = document.createElement("input");
    mealInput.id = `mealName${menuItemCount}`;
    mealInput.className = "meal-name";
    mealInput.type = "text";
    mealInput.required = true;
    mealInput.placeholder = "Example: Chicken sandwich";

    const demandLabel = document.createElement("label");
    demandLabel.htmlFor = `pastDemand${menuItemCount}`;
    demandLabel.textContent = "Past servings used (optional)";

    const demandInput = document.createElement("input");
    demandInput.id = `pastDemand${menuItemCount}`;
    demandInput.className = "past-demand";
    demandInput.type = "text";
    demandInput.required = false;
    demandInput.placeholder = "Example: 180, 195, 210, 205";

    const help = document.createElement("small");
    help.textContent = "Enter up to 7 days of servings used, oldest to newest. Leave blank to use saved records; if none exist, EcoPortion uses your typical lunch count as a first-week estimate.";

    fieldset.append(legend, dayLabel, daySelect, mealLabel, mealInput, demandLabel, demandInput, help);
    menuItems.appendChild(fieldset);
    saveWeekButton.hidden = true;
    weekPlanMessage.textContent = "";
  });

  forecastForm.addEventListener("input", () => {
    if (predictionsForWeek.length) {
      saveWeekButton.hidden = true;
      saveWeekButton.disabled = true;
      weekPlanMessage.textContent = "Recalculate after changing the menu to update the week plan.";
    }
  });

  forecastForm.addEventListener("submit", function (event) {
    event.preventDefault();

    predictionsForWeek = [];
    saveWeekButton.hidden = true;
    saveWeekButton.disabled = true;
    weekPlanMessage.textContent = "";

    const forecastDate = dateInput.value;
    const expectedLunches = Number(document.getElementById("expectedStudents").value);
    const forecastContainer = document.getElementById("forecast-container");
    if (!schoolName) {
      forecastContainer.textContent = "Add your school name in Settings before making a forecast.";
      return;
    }
    let schoolLogs = [];
    try {
      const savedLogs = JSON.parse(localStorage.getItem(`EcoPortionLogs-${getSchoolLogKey(schoolName)}`) || "[]");
      if (Array.isArray(savedLogs)) schoolLogs = savedLogs.filter(isRecordedMeal);
    } catch {}

    if (!forecastDate || new Date(`${forecastDate}T12:00:00`).getDay() !== 1 || !Number.isInteger(expectedLunches) || expectedLunches < 1) {
      forecastContainer.innerHTML = '<p class="forecast-error">Choose a Monday and enter a valid expected lunch count.</p>';
      return;
    }

    const prepBuffer = getPreparationBuffer();
    const predictions = [];
    const mealsWithoutHistory = [];

    menuItems.querySelectorAll(".menu-item-input").forEach((fieldset) => {
      const mealDate = new Date(`${forecastDate}T12:00:00`);
      mealDate.setDate(mealDate.getDate() + Number(fieldset.querySelector(".meal-day").value));
      const mealDateKey = `${mealDate.getFullYear()}-${String(mealDate.getMonth() + 1).padStart(2, "0")}-${String(mealDate.getDate()).padStart(2, "0")}`;
      const mealName = fieldset.querySelector(".meal-name").value.trim();
      const demandText = fieldset.querySelector(".past-demand").value.trim();
      const demandValues = demandText ? demandText.split(",") : [];
      const manualDemand = demandText
        ? demandValues.map((value) => Number(value.trim()))
          .filter((value) => Number.isInteger(value) && value >= 0)
        : [];
      const loggedDemand = schoolLogs
        .filter((record) => record.food.toLowerCase() === mealName.toLowerCase())
        .sort((a, b) => a.date.localeCompare(b.date))
        .slice(-7)
        .map((record) => record.prepared - record.leftover);
      const usedBaseline = demandText.length === 0 && loggedDemand.length === 0;
      const pastDemand = manualDemand.length ? manualDemand : loggedDemand.length ? loggedDemand : usedBaseline ? [expectedLunches] : [];

      if (!mealName) return;
      if (pastDemand.length < 1 || pastDemand.length > 7 || manualDemand.length !== demandValues.length) {
        mealsWithoutHistory.push(mealName);
        return;
      }

      const weights = pastDemand.map((_, index) => index + 1);
      const weightTotal = weights.reduce((sum, weight) => sum + weight, 0);
      const weightedAverage = pastDemand.reduce(
        (sum, demand, index) => sum + demand * weights[index],
        0
      ) / weightTotal;

      const predictedDemand = Math.min(expectedLunches, Math.max(0, Math.round(weightedAverage)));
      const bufferedDemand = Math.ceil(predictedDemand * (1 + prepBuffer / 100));
      const recommendedPrepared = Math.min(expectedLunches, bufferedDemand);
      const average = pastDemand.reduce((sum, demand) => sum + demand, 0) / pastDemand.length;

      predictions.push({
        mealName,
        date: mealDateKey,
        dateLabel: mealDate.toLocaleDateString(undefined, { weekday: "long", month: "short", day: "numeric" }),
        predictedDemand,
        recommendedPrepared,
        average,
        pastDemand,
        usedLogs: manualDemand.length === 0 && loggedDemand.length > 0,
        usedBaseline,
        preparationCapped: bufferedDemand > expectedLunches
      });
    });

    if (mealsWithoutHistory.length || predictions.length === 0) {
      const error = document.createElement("p");
      error.className = "forecast-error";
      error.textContent = mealsWithoutHistory.length
        ? `Add 1–7 valid past servings or saved meal records for: ${mealsWithoutHistory.join(", ")}.`
        : "Add at least one food with past servings or saved meal records.";
      forecastContainer.replaceChildren(error);
      return;
    }

    predictions.sort((a, b) => a.date.localeCompare(b.date) || a.mealName.localeCompare(b.mealName));
    forecastContainer.replaceChildren();

    predictions.forEach((prediction) => {
      const section = document.createElement("section");
      section.className = "forecast-item";

      const date = document.createElement("p");
      date.className = "forecast-date";
      date.textContent = prediction.dateLabel;

      const title = document.createElement("h3");
      title.textContent = prediction.mealName;

      const metrics = document.createElement("div");
      metrics.className = "forecast-metrics";

      const metricData = [
        ["Recent servings used", prediction.usedBaseline ? "No history yet" : prediction.pastDemand.join(", ")],
        ["Estimate based on", prediction.usedBaseline ? `${expectedLunches} typical lunches` : prediction.usedLogs ? `${prediction.pastDemand.length} saved meal records` : `${prediction.pastDemand.length} entered values`],
        ["Predicted demand", prediction.predictedDemand],
        ["Preparation buffer", `${prepBuffer}%`],
        ["Recommended prepared", prediction.recommendedPrepared],
        ["Historical average", prediction.usedBaseline ? "Not available" : Math.round(prediction.average)]
      ];

      metricData.forEach(([label, value]) => {
        const metric = document.createElement("div");
        const metricLabel = document.createElement("span");
        const metricValue = document.createElement("strong");
        metricLabel.textContent = label;
        metricValue.textContent = value;
        metric.append(metricLabel, metricValue);
        metrics.appendChild(metric);
      });

      section.append(date, title, metrics);
      if (prediction.usedBaseline) {
        const note = document.createElement("p");
        note.textContent = "First-week estimate based on typical lunches, not this meal’s history. Update it with actual results as you log meals.";
        section.appendChild(note);
      } else if (prediction.pastDemand.length < 3) {
        const note = document.createElement("p");
        note.textContent = "Rough estimate: add more past days for a steadier forecast.";
        section.appendChild(note);
      }
      if (prediction.preparationCapped) {
        const note = document.createElement("p");
        note.textContent = `The prep target is capped at ${expectedLunches} expected lunches, so the ${prepBuffer}% buffer cannot raise it above that count.`;
        section.appendChild(note);
      }

      forecastContainer.appendChild(section);
    });

    predictionsForWeek = predictions;
    saveWeekButton.hidden = false;
    saveWeekButton.disabled = false;
  });

  saveWeekButton.addEventListener("click", function () {
    if (!schoolName || !predictionsForWeek.length) return;
    const key = `EcoPortionLogs-${getSchoolLogKey(schoolName)}`;
    let savedRecords = [];
    try {
      const saved = JSON.parse(localStorage.getItem(key) || "[]");
      savedRecords = Array.isArray(saved) ? saved : [];
      let added = 0;
      let alreadyLogged = 0;

      predictionsForWeek.forEach((prediction) => {
        const isSameMeal = (record) => record.date === prediction.date &&
          String(record.food || "").toLowerCase() === prediction.mealName.toLowerCase();
        if (savedRecords.some((record) => isRecordedMeal(record) && isSameMeal(record))) {
          alreadyLogged += 1;
          return;
        }
        const entry = {
          date: prediction.date,
          food: prediction.mealName,
          prepared: prediction.recommendedPrepared,
          planned: true
        };
        const existingPlan = savedRecords.findIndex((record) => record.planned && isSameMeal(record));
        if (existingPlan >= 0) savedRecords[existingPlan] = entry;
        else savedRecords.push(entry);
        added += 1;
      });

      localStorage.setItem(key, JSON.stringify(savedRecords));
      saveWeekButton.disabled = true;
      saveWeekButton.textContent = "Week saved to Plan";
      weekPlanMessage.textContent = alreadyLogged
        ? `Saved ${added} meals. ${alreadyLogged} already-logged meals were left unchanged. `
        : `Saved ${added} meals. `;
      const planLink = document.createElement("a");
      planLink.href = "plan.html";
      planLink.textContent = "Open Plan";
      weekPlanMessage.appendChild(planLink);
    } catch {
      weekPlanMessage.textContent = "Could not save the week. Try again.";
    }
  });

}

// Make navigation buttons used as links on existing dashboard pages accessible.
document.querySelectorAll(".topbar .tabs").forEach((nav) => {
  if (nav.querySelector('a[href="plan.html"]')) return;
  const planLink = document.createElement("a");
  planLink.className = "tab plan";
  planLink.href = "plan.html";
  planLink.innerHTML = "<span>📆</span> Plan";
  if (window.location.pathname.endsWith("/plan.html")) planLink.setAttribute("aria-current", "page");
  const forecastLink = nav.querySelector('a[href="forecast.html"]');
  if (forecastLink && window.location.pathname.endsWith("/plan.html")) forecastLink.classList.remove("demand-forecast");
  if (forecastLink) forecastLink.after(planLink);
  else nav.appendChild(planLink);
});

const currentPage = window.location.pathname.split("/").pop() || "index.html";
document.querySelectorAll(".topbar .tabs .tab[href]").forEach((tab) => {
  const targetPage = new URL(tab.href, window.location.href).pathname.split("/").pop();
  const isCurrentPage = targetPage === currentPage;
  tab.classList.toggle("active", isCurrentPage);
  if (isCurrentPage) tab.setAttribute("aria-current", "page");
  else tab.removeAttribute("aria-current");
});

document.querySelectorAll(".tab[href]").forEach((tab) => {
  tab.addEventListener("keydown", function (event) {
    if (event.key === "Enter") {
      window.location.href = tab.getAttribute("href");
    }
  });
});

const settingsForm = document.getElementById("settingsForm");
if (settingsForm) {
  const schoolNameInput = document.getElementById("schoolName");
  const attendanceInput = document.getElementById("dailyAttendance");
  const participationInput = document.getElementById("lunchParticipation");
  const bufferInput = document.getElementById("prepBuffer");
  const settingsMessage = document.getElementById("settingsMessage");
  schoolNameInput.value = getSchoolName();
  attendanceInput.value = getSavedSetting("EcoPortionDailyAttendance");
  participationInput.value = getSavedSetting("EcoPortionLunchParticipation");
  bufferInput.value = getPreparationBuffer();

  settingsForm.addEventListener("submit", function (event) {
    event.preventDefault();
    const schoolName = schoolNameInput.value.trim();
    const attendance = Number(attendanceInput.value);
    const participation = Number(participationInput.value);
    const value = Number(bufferInput.value);
    if (!schoolName || !Number.isInteger(attendance) || attendance < 1 || attendance > 100000 || !Number.isInteger(participation) || participation < 1 || participation > 100 || !Number.isInteger(value) || value < 0 || value > 25) return;
    try {
      localStorage.setItem("EcoPortionSchoolName", schoolName);
      localStorage.setItem("EcoPortionDailyAttendance", String(attendance));
      localStorage.setItem("EcoPortionLunchParticipation", String(participation));
      localStorage.setItem("EcoPortionPrepBuffer", String(value));
      settingsMessage.textContent = `Saved settings for ${schoolName}. Returning to Demand Forecast…`;
      window.setTimeout(() => {
        window.location.href = "forecast.html";
      }, 900);
    } catch {
      settingsMessage.textContent = "Could not save settings in this browser.";
    }
  });
}

const logForm = document.getElementById("logForm");
if (logForm) {
  const schoolSelect = document.getElementById("school");
  schoolSelect.value = getSchoolName();
  const logDate = document.getElementById("logDate");
  const logMeal = document.getElementById("logMeal");
  const logPrepared = document.getElementById("logPrepared");
  const logLeftover = document.getElementById("logLeftover");
  const logMessage = document.getElementById("logMessage");
  const logButton = logForm.querySelector('button[type="submit"]');
  const calTitle = document.getElementById("calTitle");
  const calGrid = document.getElementById("calGrid");
  const calPrev = document.getElementById("calPrev");
  const calNext = document.getElementById("calNext");
  const today = new Date();
  const todayString = new Date(today.getTime() - today.getTimezoneOffset() * 60000)
    .toISOString().split("T")[0];
  logDate.value = todayString;

  let month = new Date(today.getFullYear(), today.getMonth(), 1);

  function storageKey() {
    return `EcoPortionLogs-${getSchoolLogKey(schoolSelect.value)}`;
  }

  function loadRecords() {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey()) || "[]");
      return Array.isArray(saved) ? saved : [];
    } catch {
      return [];
    }
  }

  let records = loadRecords();

  function renderCalendar() {
    calTitle.textContent = month.toLocaleDateString(undefined, { month: "long", year: "numeric" });
    calGrid.replaceChildren();
    ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].forEach((name) => {
      const heading = document.createElement("div");
      heading.className = "cal-dow";
      heading.textContent = name;
      calGrid.appendChild(heading);
    });

    const firstDay = new Date(month.getFullYear(), month.getMonth(), 1).getDay();
    const daysInMonth = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
    for (let blank = 0; blank < firstDay; blank += 1) {
      const empty = document.createElement("div");
      empty.className = "cal-cell cal-empty";
      calGrid.appendChild(empty);
    }

    for (let day = 1; day <= daysInMonth; day += 1) {
      const date = `${month.getFullYear()}-${String(month.getMonth() + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
      const cell = document.createElement("div");
      cell.className = "cal-cell";
      const dayNumber = document.createElement("span");
      dayNumber.className = "cal-day";
      dayNumber.textContent = day;
      cell.appendChild(dayNumber);

      records.filter((record) => record.date === date).forEach((record) => {
        const entry = document.createElement("div");
        entry.className = "cal-entry";
        const food = document.createElement("strong");
        food.textContent = record.food;
        const amounts = document.createElement("span");
        amounts.textContent = record.planned
          ? `Plan: ${record.prepared} servings to prepare`
          : `${record.prepared} prepared / ${record.leftover} left`;
        entry.append(food, amounts);
        cell.appendChild(entry);
      });
      calGrid.appendChild(cell);
    }
  }

  window.addEventListener("EcoPortionPlanAdded", function (event) {
    const entry = event.detail;
    if (!entry) return;
    records = loadRecords();
    const savedDate = new Date(`${entry.date}T12:00:00`);
    month = new Date(savedDate.getFullYear(), savedDate.getMonth(), 1);
    logDate.value = entry.date;
    logMeal.value = entry.food;
    logPrepared.value = entry.prepared;
    logLeftover.value = "";
    logMessage.textContent = `Plan added for ${entry.food}. Enter leftovers after lunch to finish the record.`;
    renderCalendar();
  });

  function updateSchoolLabel() {
    const schoolName = schoolSelect.value.trim();
    document.getElementById("logSchoolLabel").textContent = schoolName
      ? `Records for ${schoolName}`
      : "Set up your school in Settings before saving meal records.";
    logButton.disabled = !schoolName;
  }

  logForm.addEventListener("submit", function (event) {
    event.preventDefault();
    const food = logMeal.value.trim();
    const prepared = Number(logPrepared.value);
    const leftover = Number(logLeftover.value);
    if (!food || !Number.isInteger(prepared) || prepared < 1 || !Number.isInteger(leftover) || leftover < 0 || leftover > prepared) {
      logMessage.textContent = "Enter a food name and valid serving counts. Leftovers cannot exceed servings prepared.";
      return;
    }

    const entry = { date: logDate.value, food, prepared, leftover };
    const updatedRecords = records.slice();
    const plannedIndex = updatedRecords.findIndex((record) =>
      record.planned && record.date === entry.date &&
      String(record.food || "").toLowerCase() === food.toLowerCase()
    );
    if (plannedIndex >= 0) updatedRecords[plannedIndex] = entry;
    else updatedRecords.push(entry);
    try {
      localStorage.setItem(storageKey(), JSON.stringify(updatedRecords));
    } catch {
      logMessage.textContent = "Could not save this entry in the browser.";
      return;
    }

    records = updatedRecords;
    const savedDate = new Date(`${entry.date}T12:00:00`);
    month = new Date(savedDate.getFullYear(), savedDate.getMonth(), 1);
    renderCalendar();
    logMessage.textContent = `Saved ${food} to the calendar.`;
    logMeal.value = "";
    logPrepared.value = "";
    logLeftover.value = "";
  });

  calPrev.addEventListener("click", function () {
    month.setMonth(month.getMonth() - 1);
    renderCalendar();
  });
  calNext.addEventListener("click", function () {
    month.setMonth(month.getMonth() + 1);
    renderCalendar();
  });

  updateSchoolLabel();
  renderCalendar();
}

const riskForm = document.getElementById("riskForm");

if (riskForm) {
  const riskDate = document.getElementById("riskDate");
  const riskMeal = document.getElementById("riskMeal");
  const yesterdayDemand = document.getElementById("yesterdayDemand");
  const todayDemand = document.getElementById("todayDemand");
  const isFriday = document.getElementById("isFriday");
  const absencePercent = document.getElementById("absencePercent");
  const riskModal = document.getElementById("riskModal");
  const closeRiskModal = document.getElementById("closeRiskModal");
  const dismissRiskModal = document.getElementById("dismissRiskModal");
  const riskModalLevel = document.getElementById("riskModalLevel");
  const riskModalTitle = document.getElementById("riskModalTitle");
  const riskModalMessage = document.getElementById("riskModalMessage");
  const riskModalDetails = document.getElementById("riskModalDetails");
  const riskList = document.getElementById("riskList");

  const localDate = new Date(Date.now() - new Date().getTimezoneOffset() * 60000)
    .toISOString().split("T")[0];
  riskDate.value = localDate;

  function closeModal() {
    riskModal.hidden = true;
  }

  closeRiskModal.addEventListener("click", closeModal);
  dismissRiskModal.addEventListener("click", closeModal);

  riskModal.querySelector(".risk-modal-backdrop").addEventListener("click", closeModal);

  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape" && !riskModal.hidden) {
      closeModal();
    }
  });

  isFriday.addEventListener("change", function () {
    if (isFriday.checked && Number(absencePercent.value) === 0) {
      absencePercent.value = "10";
    }
  });

  riskForm.addEventListener("submit", function (event) {
    event.preventDefault();

    const previous = Number(yesterdayDemand.value);
    const observed = Number(todayDemand.value);
    const absentRate = Number(absencePercent.value);

    if (!Number.isInteger(previous) || previous <= 0 || !Number.isInteger(observed) || observed < 0 || absentRate < 0 || absentRate > 100) {
      riskModalLevel.textContent = "Invalid entry";
      riskModalLevel.className = "risk-modal-level risk-modal-neutral";
      riskModalTitle.textContent = "Check the entered numbers";
      riskModalMessage.textContent = "Yesterday's demand must be greater than zero and attendance reduction must be between 0% and 100%.";
      riskModalDetails.innerHTML = "";
      riskModal.hidden = false;
      return;
    }

    const percentChange = ((observed - previous) / previous) * 100;
    const roundedChange = Math.abs(percentChange).toFixed(1);
    const fridayAdjustment = isFriday.checked ? (observed * absentRate) / 100 : 0;
    const adjustedDemand = Math.max(0, Math.round(observed - fridayAdjustment));

    let level = "Normal demand";
    let levelClass = "risk-modal-normal";
    let message = `${riskMeal.value.trim()} demand changed by ${percentChange >= 0 ? "+" : ""}${percentChange.toFixed(1)}% compared with yesterday.`;

    if (percentChange <= -10 || (isFriday.checked && absentRate >= 10)) {
      level = "High risk: Demand decrease";
      levelClass = "risk-modal-danger";
      message = `${riskMeal.value.trim()} demand dropped ${roundedChange}% compared with yesterday${isFriday.checked ? " and the Friday/event absence adjustment is expected to reduce attendance" : ""}. Prepare fewer servings.`;
    } else if (percentChange >= 10) {
      level = "High risk: Demand increase";
      levelClass = "risk-modal-warning";
      message = `${riskMeal.value.trim()} demand increased ${roundedChange}% compared with yesterday. Consider preparing more servings.`;
    }

    riskModalLevel.textContent = level;
    riskModalLevel.className = `risk-modal-level ${levelClass}`;
    riskModalTitle.textContent = `${riskMeal.value.trim()} — daily demand alert`;
    riskModalMessage.textContent = message;
    riskModalDetails.innerHTML = `
      <div><span>Yesterday</span><strong>${previous}</strong></div>
      <div><span>Today / observed</span><strong>${observed}</strong></div>
      <div><span>Change</span><strong>${percentChange >= 0 ? "+" : ""}${percentChange.toFixed(1)}%</strong></div>
      <div><span>Adjusted prediction</span><strong>${adjustedDemand}</strong></div>
    `;
    riskModal.hidden = false;

    const alertCard = document.createElement("article");
    alertCard.className = `risk-alert-card ${levelClass}`;
    alertCard.innerHTML = `
      <p class="risk-alert-date">${riskDate.value}</p>
      <h3>${riskMeal.value.trim()}</h3>
      <p>${message}</p>
      <strong>${percentChange >= 0 ? "+" : ""}${percentChange.toFixed(1)}%</strong>
    `;

    const placeholder = riskList.querySelector(".risk-placeholder");
    if (placeholder) placeholder.remove();
    riskList.appendChild(alertCard);

    riskForm.reset();
    riskDate.value = localDate;
    absencePercent.value = "0";
  });
}

const analyticsSchool = document.getElementById("analyticsSchool");
if (analyticsSchool) {
  const schoolName = getSchoolName();
  const analyticsSchoolName = document.getElementById("analyticsSchoolName");
  const preparedTotal = document.getElementById("analyticsPrepared");
  const leftoverTotal = document.getElementById("analyticsLeftover");
  const wasteTotal = document.getElementById("analyticsWaste");
  const wasteRating = document.getElementById("analyticsWasteRating");
  const wasteChange = document.getElementById("analyticsWasteChange");
  const foodWasteChart = document.getElementById("foodWasteChart");
  const dailyWasteTrend = document.getElementById("dailyWasteTrend");
  const analyticsRecords = document.getElementById("analyticsRecords");
  const analyticsPlans = document.getElementById("analyticsPlans");
  const analyticsMonth = document.getElementById("analyticsMonth");
  const aiPlanSummary = document.getElementById("aiPlanSummary");
  const analyticsAIPlan = document.getElementById("analyticsAIPlan");
  analyticsSchool.value = getSchoolLogKey(schoolName);
  analyticsSchoolName.textContent = schoolName || "Set up your school in Settings to begin.";

  function readSchoolRecords() {
    try {
      const key = `EcoPortionLogs-${getSchoolLogKey(schoolName)}`;
      const saved = JSON.parse(localStorage.getItem(key) || "[]");
      return Array.isArray(saved) ? saved : [];
    } catch {
      return [];
    }
  }

  if (analyticsMonth) {
    const now = new Date();
    const currentMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
    const months = Array.from(new Set(readSchoolRecords()
      .map((record) => String(record.date || "").slice(0, 7))
      .filter((month) => month.length === 7 && month[4] === "-")))
      .sort((a, b) => b.localeCompare(a));
    if (!months.length) months.push(currentMonth);

    months.forEach((month) => {
      const option = document.createElement("option");
      option.value = month;
      option.textContent = new Date(`${month}-01T12:00:00`).toLocaleDateString(undefined, {
        month: "long",
        year: "numeric"
      });
      analyticsMonth.appendChild(option);
    });
    analyticsMonth.value = months.includes(currentMonth) ? currentMonth : months[0];
    analyticsMonth.disabled = !schoolName;
  }

  function updateAnalytics() {
    if (!schoolName) {
      preparedTotal.textContent = "—";
      leftoverTotal.textContent = "—";
      wasteTotal.textContent = "—";
      wasteRating.textContent = "Set up a school to get a rating.";
      wasteRating.className = "waste-rating muted";
      wasteChange.textContent = "No comparison yet.";
      wasteChange.className = "waste-change muted";
      foodWasteChart.textContent = "Add your school name in Settings, then log meals to see trends.";
      dailyWasteTrend.textContent = "Set up a school to see daily waste.";
      analyticsPlans.textContent = "Set up your school to see planned meals.";
      analyticsRecords.textContent = "Saved meal records will appear here.";
      aiPlanSummary.textContent = "Log completed meals for this month to generate school-specific AI recommendations.";
      analyticsAIPlan.replaceChildren();
      return;
    }

    const selectedMonth = analyticsMonth ? analyticsMonth.value : "";
    const allRecords = readSchoolRecords();
    const monthRecords = allRecords.filter((record) =>
      !selectedMonth || String(record.date || "").startsWith(selectedMonth)
    );
    const plannedRecords = monthRecords.filter((record) => record.planned);
    const records = monthRecords.filter(isRecordedMeal);

    analyticsPlans.replaceChildren();
    if (!plannedRecords.length) {
      analyticsPlans.textContent = "No planned meals for this month.";
    } else {
      plannedRecords.slice()
        .sort((a, b) => String(a.date).localeCompare(String(b.date)))
        .forEach((record) => {
          const row = document.createElement("div");
          row.className = "analytics-record";
          const food = document.createElement("strong");
          food.textContent = record.food;
          const date = document.createElement("time");
          date.dateTime = record.date;
          date.textContent = new Date(`${record.date}T12:00:00`).toLocaleDateString();
          const amount = document.createElement("span");
          amount.textContent = `Plan: ${record.prepared} servings to prepare`;
          row.append(food, date, amount);
          analyticsPlans.appendChild(row);
        });
    }

    let prepared = 0;
    let leftover = 0;
    const foods = new Map();
    records.forEach((record) => {
      if (!record || !record.food) return;
      const name = String(record.food).trim();
      const made = Number(record.prepared) || 0;
      const left = Number(record.leftover) || 0;
      const key = name.toLowerCase();
      prepared += made;
      leftover += left;
      const food = foods.get(key) || { name, prepared: 0, leftover: 0 };
      food.prepared += made;
      food.leftover += left;
      foods.set(key, food);
    });

    const currentWasteRate = prepared ? (leftover / prepared) * 100 : 0;
    const comparisonMonth = selectedMonth || `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, "0")}`;
    const [comparisonYear, comparisonMonthNumber] = comparisonMonth.split("-").map(Number);
    const previousDate = new Date(comparisonYear, comparisonMonthNumber - 2, 1);
    const previousMonth = `${previousDate.getFullYear()}-${String(previousDate.getMonth() + 1).padStart(2, "0")}`;
    const previousLabel = previousDate.toLocaleDateString(undefined, { month: "short", year: "numeric" });
    const previousRecords = allRecords.filter((record) =>
      isRecordedMeal(record) && String(record.date || "").startsWith(previousMonth)
    );
    const previousTotals = previousRecords.reduce((totals, record) => {
      totals.prepared += Number(record.prepared) || 0;
      totals.leftover += Number(record.leftover) || 0;
      return totals;
    }, { prepared: 0, leftover: 0 });

    preparedTotal.textContent = records.length ? prepared.toLocaleString() : "—";
    leftoverTotal.textContent = records.length ? leftover.toLocaleString() : "—";
    wasteTotal.textContent = records.length
      ? `${currentWasteRate.toFixed(1)}%`
      : "—";
    if (!records.length) {
      wasteRating.textContent = "Log meals to get a rating.";
      wasteRating.className = "waste-rating muted";
      wasteChange.textContent = "No comparison yet.";
      wasteChange.className = "waste-change muted";
    } else {
      wasteRating.textContent = currentWasteRate < 10
        ? "Excellent"
        : currentWasteRate < 20 ? "Good" : "Needs attention";
      wasteRating.className = `waste-rating ${currentWasteRate < 10 ? "excellent" : currentWasteRate < 20 ? "good" : "high"}`;

      if (previousRecords.length && previousTotals.prepared) {
        const previousWasteRate = (previousTotals.leftover / previousTotals.prepared) * 100;
        const change = currentWasteRate - previousWasteRate;
        const sign = change > 0 ? "+" : change < 0 ? "−" : "";
        wasteChange.textContent = `${sign}${Math.abs(change).toFixed(1)} percentage points vs ${previousLabel}`;
        wasteChange.className = `waste-change ${change < 0 ? "improved" : change > 0 ? "worsened" : "neutral"}`;
      } else {
        wasteChange.textContent = `No ${previousLabel} data to compare.`;
        wasteChange.className = "waste-change muted";
      }
    }
    foodWasteChart.replaceChildren();
    dailyWasteTrend.replaceChildren();
    analyticsRecords.replaceChildren();

    if (!records.length) {
      foodWasteChart.textContent = "No completed meal records for this month yet.";
      dailyWasteTrend.textContent = "No completed meal records for this month yet.";
      analyticsRecords.textContent = "Save actual leftovers after service to see this month's statistics.";
      aiPlanSummary.textContent = "Log completed meals for this month to generate school-specific AI recommendations.";
      analyticsAIPlan.replaceChildren();
      return;
    }

    Array.from(foods.values())
      .sort((a, b) => (b.leftover / b.prepared) - (a.leftover / a.prepared))
      .forEach((food) => {
        const rate = food.prepared ? (food.leftover / food.prepared) * 100 : 0;
        const row = document.createElement("div");
        row.className = "analytics-food-row";
        const label = document.createElement("strong");
        label.textContent = food.name;
        const value = document.createElement("span");
        value.textContent = `${rate.toFixed(1)}% waste`;
        const track = document.createElement("div");
        track.className = "analytics-bar-track";
        const bar = document.createElement("span");
        bar.className = "analytics-bar";
        bar.style.width = `${Math.min(rate, 100)}%`;
        track.appendChild(bar);
        row.append(label, value, track);
        foodWasteChart.appendChild(row);
      });

    const dailyTotals = new Map();
    records.forEach((record) => {
      const date = String(record.date || "");
      if (!date) return;
      const totals = dailyTotals.get(date) || { prepared: 0, leftover: 0 };
      totals.prepared += Number(record.prepared) || 0;
      totals.leftover += Number(record.leftover) || 0;
      dailyTotals.set(date, totals);
    });

    Array.from(dailyTotals.entries())
      .sort(([dateA], [dateB]) => dateA.localeCompare(dateB))
      .forEach(([date, totals]) => {
        const rate = totals.prepared ? (totals.leftover / totals.prepared) * 100 : 0;
        const row = document.createElement("div");
        row.className = "analytics-day-row";
        const day = document.createElement("time");
        day.dateTime = date;
        day.textContent = new Date(`${date}T12:00:00`).toLocaleDateString(undefined, {
          weekday: "short",
          month: "short",
          day: "numeric"
        });
        const amount = document.createElement("span");
        amount.textContent = `${totals.leftover.toLocaleString()} / ${totals.prepared.toLocaleString()} servings left over`;
        const percentage = document.createElement("strong");
        percentage.textContent = `${rate.toFixed(1)}%`;
        const track = document.createElement("div");
        track.className = "analytics-bar-track";
        track.setAttribute("role", "img");
        track.setAttribute("aria-label", `${rate.toFixed(1)}% of servings left over`);
        const bar = document.createElement("span");
        bar.className = "analytics-bar";
        bar.style.width = `${Math.min(rate, 100)}%`;
        track.appendChild(bar);
        row.append(day, amount, percentage, track);
        dailyWasteTrend.appendChild(row);
      });

    records.slice()
      .sort((a, b) => String(b.date).localeCompare(String(a.date)))
      .slice(0, 10)
      .forEach((record) => {
        const row = document.createElement("div");
        row.className = "analytics-record";
        const food = document.createElement("strong");
        food.textContent = record.food;
        const date = document.createElement("time");
        date.dateTime = record.date;
        date.textContent = new Date(`${record.date}T12:00:00`).toLocaleDateString();
        const detail = document.createElement("span");
        detail.textContent = `${record.prepared} prepared / ${record.leftover} left over`;
        row.append(food, date, detail);
        analyticsRecords.appendChild(row);
      });

    const foodList = Array.from(foods.values()).sort((a, b) =>
      (b.prepared ? b.leftover / b.prepared : 0) - (a.prepared ? a.leftover / a.prepared : 0)
    );
    const highestWasteFood = foodList.find((food) => food.prepared > 0);

    const aiDailyTotals = new Map();
    records.forEach((record) => {
      const date = String(record.date || "");
      if (!date) return;
      const totals = aiDailyTotals.get(date) || { prepared: 0, leftover: 0 };
      totals.prepared += Number(record.prepared) || 0;
      totals.leftover += Number(record.leftover) || 0;
      aiDailyTotals.set(date, totals);
    });
    const highestWasteDay = Array.from(aiDailyTotals.entries())
      .sort(([, a], [, b]) => {
        const aRate = a.prepared ? a.leftover / a.prepared : 0;
        const bRate = b.prepared ? b.leftover / b.prepared : 0;
        return bRate - aRate;
      })[0];

    const goalPoints = Math.min(3, Math.max(1, currentWasteRate.toFixed(1) / 10));
    aiPlanSummary.textContent = highestWasteFood
      ? `AI can reduce waste by forecasting attendance, then adjusting prep for ${highestWasteFood.name} (currently ${highestWasteFood.prepared ? ((highestWasteFood.leftover / highestWasteFood.prepared) * 100).toFixed(1) : "0.0"}% leftovers). Start by targeting a ${goalPoints.toFixed(1)} percentage-point reduction in the overall waste rate.`
      : "AI can reduce waste by forecasting attendance and using each meal record to improve the next prep target.";

    analyticsAIPlan.replaceChildren();

    const planSteps = [
      {
        title: "Forecast demand with AI",
        text: "In Demand Forecast, combine attendance history, weather, and the next school day to set a prep target instead of preparing a fixed quantity."
      },
      {
        title: highestWasteFood ? `Target ${highestWasteFood.name}` : "Target high-waste foods",
        text: highestWasteFood
          ? `Pilot a 5–10% smaller prep target for this food, use smaller portion options, and compare actual leftovers with the forecast the next time it is served.`
          : "Review the highest-waste menu items and pilot smaller prep targets or portion options."
      },
      {
        title: highestWasteDay ? "Improve the risky day" : "Use Smart Risk Alerts",
        text: highestWasteDay
          ? `Review ${new Date(`${highestWasteDay[0]}T12:00:00`).toLocaleDateString(undefined, { weekday: "long", month: "short", day: "numeric" })} demand and menu mix, then enable a Smart Risk Alert before the next similar service.`
          : "Review predicted risk before service, adjust staffing and prep, and log the result afterward so the system can learn."
      }
    ];

    planSteps.forEach((step, index) => {
      const article = document.createElement("article");
      article.className = "ai-plan-step";
      const number = document.createElement("span");
      number.textContent = String(index + 1);
      const content = document.createElement("div");
      const title = document.createElement("h3");
      title.textContent = step.title;
      const text = document.createElement("p");
      text.textContent = step.text;
      content.append(title, text);
      article.append(number, content);
      analyticsAIPlan.appendChild(article);
    });
  }

  if (analyticsMonth) analyticsMonth.addEventListener("change", updateAnalytics);
  updateAnalytics();
}


document.querySelectorAll('.tabs .tab').forEach(link => {
  const page = link.getAttribute('href');
  if (page === location.pathname.split('/').pop()) {
    link.classList.add('active');
    link.setAttribute('aria-current', 'page');
  }
});



(function () {
  const aiForm = document.getElementById("forecastForm");
  if (!aiForm) return;
  const aiContainer = document.getElementById("forecast-container");
  const aiSaveButton = document.getElementById("saveWeekPlan");
  const aiPlan = new Map(); // "date|meal" -> AI recommended servings
  let aiRun = 0;

  const isoDate = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const weekdayOf = (iso) => new Date(`${iso}T12:00:00`).toLocaleDateString("en-US", { weekday: "long" });
  const storageKey = () => `EcoPortionLogs-${getSchoolLogKey(getSchoolName())}`;
  const readRecords = () => {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey()) || "[]");
      return Array.isArray(saved) ? saved : [];
    } catch {
      return [];
    }
  };

  // Runs right after the normal forecast has been shown, then improves it with AI.
  aiForm.addEventListener("submit", async function () {
    const run = ++aiRun;
    aiPlan.clear();
    const cards = [...aiContainer.querySelectorAll(".forecast-item")];
    if (!cards.length) return; // the normal forecast showed an error, nothing to improve

    const start = document.getElementById("forecastDate").value;
    const expected = Number(document.getElementById("expectedStudents").value);
    const buffer = getPreparationBuffer();
    const logs = readRecords().filter(isRecordedMeal);

    const items = [];
    aiForm.querySelectorAll(".menu-item-input").forEach((fieldset) => {
      const meal = fieldset.querySelector(".meal-name").value.trim();
      if (!meal) return;
      const day = new Date(`${start}T12:00:00`);
      day.setDate(day.getDate() + Number(fieldset.querySelector(".meal-day").value));
      const iso = isoDate(day);
      const history = logs
        .filter((r) => String(r.food).toLowerCase() === meal.toLowerCase())
        .sort((a, b) => a.date.localeCompare(b.date))
        .slice(-14)
        .map((r) => ({ date: r.date, weekday: weekdayOf(r.date), prepared: r.prepared, leftover: r.leftover, served: r.prepared - r.leftover }));
      const text = fieldset.querySelector(".past-demand").value.trim();
      const typed = text ? text.split(",").map((v) => Number(v.trim())).filter((v) => Number.isInteger(v) && v >= 0) : [];
      if (!history.length && !typed.length) return; // nothing to learn from
      items.push({
        mealName: meal,
        date: iso,
        weekday: weekdayOf(iso),
        pastDemand: typed.length ? typed : history.slice(-7).map((h) => h.served),
        loggedHistory: history,
        label: day.toLocaleDateString(undefined, { weekday: "long", month: "short", day: "numeric" })
      });
    });
    if (!items.length) return;

    aiSaveButton.disabled = true;
    const status = document.createElement("p");
    status.className = "forecast-placeholder";
    status.textContent = "Improving the forecast with AI…";
    aiContainer.appendChild(status);

    let results = null;
    try {
      const response = await fetch("/api/forecast", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ expectedStudents: expected, items: items.map(({ label, ...rest }) => rest) })
      });
      if (response.ok) results = (await response.json()).items;
    } catch (error) {
      console.error(error);
    }
    if (run !== aiRun) return; // the form was calculated again; ignore this old answer
    status.remove();

    let applied = 0;
    items.forEach((item, i) => {
      const out = results && results[i];
      if (!out || !Number.isFinite(out.predictedDemand)) return;
      const predicted = Math.min(expected, out.predictedDemand);
      const buffered = Math.ceil(predicted * (1 + buffer / 100));
      const recommended = Math.min(expected, buffered);
      const card = cards.find((c) => !c.dataset.aiDone &&
        c.querySelector("h3").textContent === item.mealName &&
        c.querySelector(".forecast-date").textContent === item.label);
      if (!card) return;
      card.dataset.aiDone = "1";
      card.querySelectorAll(".forecast-metrics div").forEach((row) => {
        const label = row.querySelector("span").textContent;
        const value = row.querySelector("strong");
        if (label === "Predicted demand") value.textContent = predicted;
        if (label === "Recommended prepared") value.textContent = recommended;
      });
      card.querySelectorAll("p").forEach((p) => {
        if (p.textContent.startsWith("The prep target is capped")) p.remove();
      });
      const note = document.createElement("p");
      note.textContent = `AI forecast (${out.confidence} confidence): ${out.reasoning}`;
      card.appendChild(note);
      if (buffered > expected) {
        const capNote = document.createElement("p");
        capNote.textContent = `The prep target is capped at ${expected} expected lunches, so the ${buffer}% buffer cannot raise it above that count.`;
        card.appendChild(capNote);
      }
      aiPlan.set(`${item.date}|${item.mealName.toLowerCase()}`, recommended);
      applied += 1;
    });

    if (!applied) {
      const fallback = document.createElement("p");
      fallback.className = "forecast-placeholder";
      fallback.textContent = "AI forecast unavailable right now, so these use the standard estimate from your records.";
      aiContainer.appendChild(fallback);
    }
    if (!aiSaveButton.hidden) aiSaveButton.disabled = false;
  });

  // After "Save week to Plan" runs, replace the saved prep numbers with the AI ones.
  aiSaveButton.addEventListener("click", function () {
    if (!aiPlan.size) return;
    try {
      const records = readRecords();
      records.forEach((r) => {
        const key = `${r.date}|${String(r.food || "").toLowerCase()}`;
        if (r.planned && aiPlan.has(key)) r.prepared = aiPlan.get(key);
      });
      localStorage.setItem(storageKey(), JSON.stringify(records));
    } catch (error) {
      console.error(error);
    }
  });
})();