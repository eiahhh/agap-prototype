// The time a server render starts. Server components render once per request, so reading the clock
// here (outside the component) is safe: every section of the page then agrees on what "now" is.
export function request_time(): number {
    return Date.now();
}
