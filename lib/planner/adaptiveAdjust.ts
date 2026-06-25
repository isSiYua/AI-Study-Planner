import { randomUUID } from "crypto";
import type { StudyDay } from "@/lib/types";
import type { Locale } from "@/lib/i18n";

export function adjustNextDay(completedDay: StudyDay, nextDay?: StudyDay, locale: Locale = "en") {
  const zh = locale === "zh";
  if (!nextDay) {
    return {
      nextDay,
      suggestion: zh ? "这是最后一天，不需要调整后续计划。" : "This was the final day, so no next-day adjustment was needed."
    };
  }

  const updated: StudyDay = {
    ...nextDay,
    checklist: [...nextDay.checklist],
    steps: [...nextDay.steps],
    codeTasks: [...nextDay.codeTasks],
    readingTasks: [...nextDay.readingTasks],
    selfTestQuestions: [...nextDay.selfTestQuestions],
    deliverables: [...nextDay.deliverables],
    adjustmentNote: nextDay.adjustmentNote || "",
    updatedAt: new Date().toISOString()
  };

  const notes: string[] = [];

  if (completedDay.status === "skipped") {
    updated.steps.unshift(zh ? `恢复块：开始新内容前，先花 30 分钟回顾第 ${completedDay.day} 天。` : `Recovery block: spend 30 minutes reviewing Day ${completedDay.day} before starting.`);
    updated.checklist.unshift({
      id: randomUUID(),
      text: zh ? `回顾被跳过的第 ${completedDay.day} 天，并标出仍然重要的部分。` : `Review skipped Day ${completedDay.day} and mark the parts that still matter.`,
      completed: false
    });
    notes.push(zh ? "上一天被跳过，所以明天会先安排一个短恢复块。" : "Previous day was skipped, so tomorrow starts with a short recovery block.");
  }

  const completionRate = completedDay.completionRate ?? 100;
  if (completionRate < 60) {
    const unfinished = completedDay.checklist.filter((item) => !item.completed).slice(0, 4);
    for (const item of unfinished) {
      updated.checklist.unshift({
        id: randomUUID(),
        text: zh ? `从第 ${completedDay.day} 天顺延：${item.text}` : `Carry-over from Day ${completedDay.day}: ${item.text}`,
        completed: false
      });
    }
    updated.steps.unshift(zh ? "先完成顺延任务；如果总学习时间用完，就停止新增内容。" : "Finish the carried-over items first; stop if total study time is exhausted.");
    notes.push(zh ? "完成率低于 60%，未完成任务已滚动到下一天。" : "Completion rate was below 60%, so unfinished work was rolled into the next day.");
  }

  if ((completedDay.difficultyRating ?? 0) >= 4) {
    updated.steps.unshift(zh ? "基础复习：写下昨天最难的 3 个概念。" : "Foundation review: write down the 3 concepts that felt hardest yesterday.");
    updated.selfTestQuestions.unshift(zh ? `第 ${completedDay.day} 天最难的地方是什么？什么例子能让它更清楚？` : `What made Day ${completedDay.day} difficult, and what example would make it clearer?`);
    updated.checklist.unshift({
      id: randomUUID(),
      text: zh ? "学习新内容前，先完成 20 分钟复习。" : "Complete a 20-minute review before new material.",
      completed: false
    });
    notes.push(zh ? "难度评分较高，明天会增加复习并降低开局负担。" : "Difficulty was high, so tomorrow includes extra review and a lighter start.");
  }

  if (
    completedDay.actualTimeSpentMinutes &&
    completedDay.actualTimeSpentMinutes > completedDay.estimatedMinutes * 1.5
  ) {
    updated.estimatedMinutes = Math.max(45, Math.round(updated.estimatedMinutes * 0.8));
    updated.steps.unshift(zh ? "减负日：优先完成核心任务，可选任务当作 bonus。" : "Reduced-load day: prioritize core tasks and treat optional tasks as bonus.");
    notes.push(zh ? "实际用时明显高于预估，明天任务量减少约 20%。" : "Actual time was much higher than estimated, so tomorrow is reduced by about 20%.");
  }

  if (
    completedDay.status === "completed" &&
    completionRate >= 90 &&
    (completedDay.difficultyRating ?? 3) <= 2 &&
    completedDay.actualTimeSpentMinutes &&
    completedDay.actualTimeSpentMinutes < completedDay.estimatedMinutes * 0.6
  ) {
    updated.estimatedMinutes = Math.round(updated.estimatedMinutes * 1.1);
    updated.steps.push(
      zh
        ? "进阶挑战：如果核心任务提前完成，用额外 20-30 分钟做一个小变体，不要只停在教程代码。"
        : "Stretch challenge: if core tasks finish early, spend 20-30 extra minutes on a small variation instead of stopping at tutorial code."
    );
    updated.codeTasks.push(
      zh
        ? `加餐代码任务：基于第 ${updated.day} 天代码，自己改一个关键参数或模块，并记录结果变化。`
        : `Bonus coding task: modify one key parameter or module in Day ${updated.day}'s code and record what changes.`
    );
    updated.checklist.push({
      id: randomUUID(),
      text: zh ? "完成一个进阶小变体，并写下它和原版的区别。" : "Complete one small stretch variation and write how it differs from the original.",
      completed: false
    });
    updated.selfTestQuestions.push(
      zh
        ? "如果今天内容很轻松，我能不能不用看教程，自己改出一个新实验？"
        : "If today's content felt easy, can I create a new experiment without following the tutorial?"
    );
    notes.push(
      zh
        ? "今天完成很快且难度较低，明天增加一个进阶挑战，并把预计时间小幅提高。"
        : "Today was completed quickly with low difficulty, so tomorrow gets a stretch challenge and a slightly higher estimate."
    );
  }

  updated.adjustmentNote = [updated.adjustmentNote, ...notes].filter(Boolean).join(" ");

  return {
    nextDay: updated,
    suggestion: notes.length ? notes.join(" ") : (zh ? "不需要明显调整。" : "No major adjustment was needed.")
  };
}
