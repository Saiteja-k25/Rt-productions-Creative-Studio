/* The brief (Home's pop-up and /contact): every field is required; in reading order the first problem is named and
   focused. Then it goes to the studio inbox through FormSubmit's AJAX endpoint (the site has no server). */
const $ = (s: string) => document.querySelector(s) as HTMLElement;
// the footer's word -> the service it pre-ticks
export const SERVICE_FOR: Record<string, string> = { brand: 'Brand building', reels: 'Video production', content: 'Content strategy', campaign: 'Creative campaigns' };

export function wireBrief(briefForm: HTMLFormElement) {
  const briefNote = $('#briefNote');
  const briefHint = briefNote.textContent || '';
  const field = (n: string) => briefForm.elements.namedItem(n) as HTMLInputElement;
  const group = (n: string) => briefForm.querySelector<HTMLFieldSetElement>(`[data-group="${n}"]`);
  briefForm.addEventListener('input', (e) => {
    const t = e.target as HTMLElement;
    t.removeAttribute('aria-invalid');
    t.closest('[data-group]')?.removeAttribute('data-invalid');
  });
  briefForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = new FormData(briefForm);
    const v = (k: string) => String(f.get(k) || '').trim();
    const [name, phone, email, details] = [v('name'), v('phone'), v('email'), v('details')];
    const digits = phone.replace(/\D/g, '');
    // every field is required; in reading order, the first problem is named and focused
    const problem: [string, string] | null =
      !name ? ['name', 'Please add your name.']
      : !v('brand') ? ['brand', 'Please add your brand or company name.']
      : !phone ? ['phone', 'Please add your phone or WhatsApp number.']
      : digits.length < 10 || digits.length > 13 ? ['phone', 'That phone number looks incomplete.']
      : !email ? ['email', 'Please add your email.']
      : !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) ? ['email', 'That email looks incomplete.']
      : !f.getAll('services').length ? ['services', 'Please pick at least one thing you need.']
      : !v('budget') ? ['budget', 'Please pick a budget range.']
      : !v('timeline') ? ['timeline', 'Please pick a timeline.']
      : details.length < 15 ? ['details', 'Please add a few lines about the project.']
      : null;
    briefNote.classList.toggle('is-error', !!problem);
    if (problem) {
      briefNote.textContent = problem[1];
      const g = group(problem[0]);
      if (g) { g.setAttribute('data-invalid', ''); (g.querySelector('input') as HTMLInputElement).focus(); }
      else { field(problem[0]).setAttribute('aria-invalid', 'true'); field(problem[0]).focus(); }
      return;
    }
    if (v('_honey')) return;                         // only bots fill the hidden field
    const send = briefForm.querySelector('button[type="submit"]') as HTMLButtonElement;
    send.disabled = true;
    briefNote.textContent = 'Sending…';
    try {
      const res = await fetch(briefForm.dataset.endpoint as string, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          _subject: `New brief from ${name}${v('brand') ? `, ${v('brand')}` : ''} (rtproductions website)`,
          _template: 'table', _captcha: 'false', ...(email ? { _replyto: email } : {}),
          Name: name, Brand: v('brand'), Phone: phone, Email: email,
          Services: f.getAll('services').join(', '), Budget: v('budget'), Timeline: v('timeline'), Details: details,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || String(data.success) !== 'true') throw new Error(data.message || res.statusText);
      briefForm.hidden = true;
      $('[data-done-name]').textContent = `, ${name.split(' ')[0]}`;
      const done = $('#briefDone');
      done.hidden = false;
      done.focus();
    } catch (err) {
      console.warn('Brief not sent:', err);
      briefNote.classList.add('is-error');
      briefNote.textContent = "That didn't send. Please try again, or email rtproductions97@gmail.com.";
    } finally {
      send.disabled = false;
      if (!briefNote.classList.contains('is-error') && !briefForm.hidden) briefNote.textContent = briefHint;
    }
  });
}
