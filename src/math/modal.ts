import { generate, Problem } from "./generator";
import { sfx } from "../effects/sound";
import { mathState } from "./stats";

export function askMath(): Promise<boolean> {
  return new Promise((resolve) => {
    const modal = document.getElementById("mathModal")!;
    const promptEl = document.getElementById("mathPrompt")!;
    const choicesEl = document.getElementById("mathChoices")!;
    const feedbackEl = document.getElementById("mathFeedback")!;

    const problem: Problem = generate();
    let resolved = false;

    promptEl.textContent = `${problem.prompt} = ?`;
    feedbackEl.textContent = "";
    choicesEl.innerHTML = "";

    for (const c of problem.choices) {
      const btn = document.createElement("button");
      btn.className = "choice";
      btn.textContent = String(c);
      btn.onclick = () => {
        if (resolved) return;
        if (c === problem.answer) {
          btn.classList.add("correct");
          mathState.recordCorrect(problem.op, problem.factKey);
          const streak = mathState.stats.currentStreak;
          feedbackEl.textContent =
            streak >= 3 ? `Correct! Streak: ${streak}` : "Correct! Nice work.";
          resolved = true;
          sfx.correct();
          setTimeout(() => {
            modal.classList.add("hidden");
            resolve(true);
          }, 450);
        } else {
          btn.classList.add("wrong");
          btn.disabled = true;
          mathState.recordWrong(problem.op, problem.factKey);
          feedbackEl.textContent = "Try again!";
          sfx.wrong();
        }
      };
      choicesEl.appendChild(btn);
    }

    modal.classList.remove("hidden");
  });
}
