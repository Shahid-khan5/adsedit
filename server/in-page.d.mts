type Face = { family: string; weight: string; style: string; url: string };
export function fontFaces(html: string, pageUrl: string, sheets: { url: string; text: string }[], fonts: { headings: string; text: string }): Face[];
export function extraLinks(html: string, home: string): string[];
