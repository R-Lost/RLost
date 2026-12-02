export function getSearchUrl(formData: FormData)
{
    const text = String(formData.get('q') ?? '').trim();
    if (text === '') return;

    return "/loading?" + new URLSearchParams({ q: text }).toString();
}
