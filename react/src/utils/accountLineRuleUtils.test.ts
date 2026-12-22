import { describe, expect, it } from "vitest";
import AccountLineRule from "@/interfaces/AccountLineRule";
import { toAccountSuggestions } from "./accountLineRuleUtils";

const rule = (accountId: number, posteId: number): AccountLineRule => new AccountLineRule({ label: "Courses", accountId, posteId, natureId: 3 });

describe("toAccountSuggestions", () => {
    it("drops the poste of another account but keeps the nature", () => {
        const [suggestion] = toAccountSuggestions([rule(2, 20)], 1);

        expect(suggestion.posteId).toBeUndefined();
        expect(suggestion.natureId).toBe(3);
    });

    it.each([
        ["first", [rule(1, 10), rule(2, 20)]],
        ["last", [rule(2, 20), rule(1, 10)]],
    ])("prefers the rule of the account when it comes %s", (_, rules) => {
        expect(toAccountSuggestions(rules, 1).map(({ posteId }) => posteId)).toEqual([10]);
    });
});
