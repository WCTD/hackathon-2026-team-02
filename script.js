

const form = document.getElementById("wasteForm");


form.addEventListener("submit", function(event) {
  event.preventDefault();


  const prepared = Number(document.getElementById("prepared").value);
  const leftover = Number(document.getElementById("leftover").value);
  const result = document.getElementById("result");


  if (
    !Number.isInteger(prepared) ||
    !Number.isInteger(leftover) ||
    prepared <= 0 ||
    leftover < 0 ||
    leftover > prepared
  ) {
    result.textContent = "Please enter valid numbers. Leftovers cannot exceed meals prepared.";
    return;
  }


  const wasteRate = (leftover / prepared) * 100;
  const used = prepared - leftover;


  document.getElementById("preparedStat").textContent = prepared;
  document.getElementById("leftoverStat").textContent = leftover;
  document.getElementById("wasteStat").textContent = wasteRate.toFixed(1) + "%";


  result.textContent =
    `${used} meals were used. ${leftover} were left over. ` +
    `Your leftover rate was ${wasteRate.toFixed(1)}%.`;
});


