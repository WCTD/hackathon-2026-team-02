const planDays = document.getElementById("planDays");

if (planDays) {
  const schoolHeading = document.getElementById("planSchoolName");
  const weekLabel = document.getElementById("planWeekLabel");
  let schoolName = getSchoolName();
  const today = new Date();
  let weekStart = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  weekStart.setDate(weekStart.getDate() - (weekStart.getDay() + 6) % 7);
  if (today.getDay() === 0 || today.getDay() === 5) weekStart.setDate(weekStart.getDate() + 7);
  let records = [];

  const dateKey = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
  const isActual = (record) => !record.planned && Number.isInteger(Number(record.prepared)) && Number.isInteger(Number(record.leftover));
  const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[character]);

  function renderWeek() {
    schoolName = getSchoolName();
    schoolHeading.textContent = schoolName || "Set up your school in Settings to begin.";
    planDays.replaceChildren();

    const lastDay = new Date(weekStart);
    lastDay.setDate(lastDay.getDate() + 4);
    weekLabel.textContent = `${weekStart.toLocaleDateString(undefined, { month: "short", day: "numeric" })} – ${lastDay.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}`;

    if (!schoolName) {
      planDays.innerHTML = '<section class="card plan-message">Add your school in <a href="settings.html">Settings</a> before making a meal plan.</section>';
      return;
    }

    try {
      const saved = JSON.parse(localStorage.getItem(`EcoPortionLogs-${getSchoolLogKey(schoolName)}`) || "[]");
      records = Array.isArray(saved) ? saved : [];
    } catch {
      records = [];
    }

    for (let offset = 0; offset < 5; offset += 1) {
      const date = new Date(weekStart);
      date.setDate(date.getDate() + offset);
      const key = dateKey(date);
      const meals = new Map();
      records.filter((record) => record.date === key && (record.planned || isActual(record)))
        .forEach((record) => {
          const foodKey = String(record.food || "").trim().toLowerCase();
          const saved = meals.get(foodKey);
          if (foodKey && (!saved || (saved.planned && !record.planned))) meals.set(foodKey, record);
        });

      const mealList = [...meals.values()].sort((a, b) => String(a.food).localeCompare(String(b.food)));
      const dayName = date.toLocaleDateString(undefined, { weekday: "long" });
      const dateLabel = date.toLocaleDateString(undefined, { month: "long", day: "numeric" });
      const mealRows = mealList.map((meal, index) => `
        <div class="plan-meal" data-food="${escapeHtml(meal.food)}">
          <div><strong>${escapeHtml(meal.food)}</strong><p>${meal.prepared} servings to prepare</p></div>
          <label for="leftover-${offset}-${index}">Leftovers
            <input id="leftover-${offset}-${index}" type="number" min="0" max="${Number(meal.prepared)}" step="1" required value="${isActual(meal) ? Number(meal.leftover) : ""}" aria-label="${escapeHtml(meal.food)} servings left over">
          </label>
        </div>`).join("");
      const dayStatus = !mealList.length
        ? "No plan yet"
        : mealList.every(isActual) ? "Logged" : `${mealList.length} ${mealList.length === 1 ? "meal" : "meals"} planned`;

      planDays.insertAdjacentHTML("beforeend", `
        <details class="card plan-day" data-date="${key}">
          <summary><span><strong>${dayName}</strong><small>${dateLabel}</small></span><span class="plan-day-status">${dayStatus}</span></summary>
          ${mealList.length
            ? `<form class="plan-day-form" data-date="${key}">${mealRows}<button type="submit">Save day’s leftovers</button><p class="plan-message" aria-live="polite"></p></form>`
            : '<p class="plan-empty-day">No meals planned. <a href="forecast.html">Create a forecast</a></p>'}
        </details>`);
    }
  }

  planDays.addEventListener("submit", (event) => {
    const form = event.target.closest(".plan-day-form");
    if (!form) return;
    event.preventDefault();
    const updated = records.slice();
    form.querySelectorAll(".plan-meal").forEach((row) => {
      const food = row.dataset.food.toLowerCase();
      const matches = updated.map((record, index) => ({ record, index }))
        .filter(({ record }) => record.date === form.dataset.date && String(record.food || "").toLowerCase() === food);
      const match = matches.find(({ record }) => isActual(record)) || matches[0];
      updated[match.index] = {
        date: form.dataset.date,
        food: match.record.food,
        prepared: Number(match.record.prepared),
        leftover: Number(row.querySelector("input").value)
      };
    });

    try {
      localStorage.setItem(`EcoPortionLogs-${getSchoolLogKey(schoolName)}`, JSON.stringify(updated));
      renderWeek();
      const savedDay = [...planDays.querySelectorAll(".plan-day")].find((day) => day.dataset.date === form.dataset.date);
      if (savedDay) {
        savedDay.open = true;
        savedDay.querySelector(".plan-message").textContent = "Leftovers saved for this day.";
      }
    } catch {
      form.querySelector(".plan-message").textContent = "Could not save this day. Try again.";
    }
  });

  document.getElementById("previousWeek").addEventListener("click", () => {
    weekStart.setDate(weekStart.getDate() - 7);
    renderWeek();
  });
  document.getElementById("nextWeek").addEventListener("click", () => {
    weekStart.setDate(weekStart.getDate() + 7);
    renderWeek();
  });
  document.getElementById("printPlan").addEventListener("click", () => window.print());
  window.addEventListener("pageshow", renderWeek);
  renderWeek();
}
