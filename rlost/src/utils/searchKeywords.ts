export function buildSearchPrompt(query: string) {
    return "This is a lost and found website. The user is searching for a lost item. " +
        "The item is a " +
        query +
        ". We need to search the database, give 5-15 keywords to search " +
        "the database for. Reply with only the keywords, separated by commas.";
}

export function parseKeywords(keywords: string) {
    return keywords.split(",").map((keyword) => keyword.trim()).filter(Boolean);
}

export function buildResultsUrl(keywordList: string[], query: string | null) {
    const text = keywordList.join(",").trim();
    return "/search/results?" + new URLSearchParams({
        q: text,
        original: query ?? "",
    }).toString();
}
