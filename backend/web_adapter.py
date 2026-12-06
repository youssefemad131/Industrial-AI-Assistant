"""Maps an engine result to the JSON contract used by web/factorylens_web.html."""
import re

NA = "Not applicable: this reply is not a data answer, so nothing was calculated."


def _bullets(items, empty):
    return "\n".join(f"\u2022 {x}" for x in items) if items else empty


def _headline(res):
    """Chat-bubble sentence: the key finding (for a calculation request, the worked example with the numbers)."""
    f = res["facts"]
    if not f:
        return "Answer ready. See the three blocks below."
    if res["intent"].endswith("+calculation") and len(f) > 1:
        return f[1]
    return f[0]


def to_web(res: dict, persona: str | None = None) -> dict:
    out = {
        "persona": persona, "intent": res["intent"], "type": res["type"],
        "session_id": res.get("session_id"), "quick_replies": res.get("quick_replies", []),
        "lang": res.get("lang", "en"),
        "full_text": res.get("reply", ""),   # plain-text version of the whole answer (used by Node for the optional Claude summary check)
    }
    if res["type"] == "answer":
        hyps = res["hypotheses"]
        found = re.findall(r"Evidence: (moderate|weak)", " ".join(hyps))
        strength = "moderate" if "moderate" in found else "weak" if found else "Not assessed (no hypothesis offered)"
        out.update(
            reply=_headline(res),
            observed=_bullets(res["facts"], "No observed fact could be validated."),
            hypothesis=_bullets(hyps, "None offered for this question."),
            missing_data=_bullets(res["missing"], "None listed."),
            evidence_strength=strength, source=res["source"], time_range=res["time_range"],
            next_check=res["next_check"],
        )
    else:  # clarify / handover / refusal / fallback / greeting / error
        out.update(reply=res["reply"], observed=NA, hypothesis="None.", missing_data="Not assessed.",
                   evidence_strength="Not assessed", source="-", time_range="-",
                   next_check=("Choose one of the quick replies." if res.get("quick_replies") else "-"))
        if res.get("handover_to"):
            out["handover_to"] = res["handover_to"]
    return out
