import { addWeeks, addMonths, addYears } from "date-fns";
import { RecurringExpenseFrequency } from "../entities/RecurringExpense";

export function computeNextOccurrence(current: Date, frequency: RecurringExpenseFrequency): Date {
    switch (frequency) {
        case RecurringExpenseFrequency.WEEKLY:
            return addWeeks(current, 1);
        case RecurringExpenseFrequency.MONTHLY:
            return addMonths(current, 1);
        case RecurringExpenseFrequency.QUARTERLY:
            return addMonths(current, 3);
        case RecurringExpenseFrequency.YEARLY:
            return addYears(current, 1);
        default:
            throw new Error(`Unknown frequency: ${frequency}`);
    }
}
