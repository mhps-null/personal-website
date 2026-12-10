import { env, createExecutionContext, waitOnExecutionContext, SELF } from 'cloudflare:test';
import { describe, it, expect } from 'vitest';
import worker from '../src/worker.js';

describe('contact-form-worker', () => {
	it('handles CORS preflight for localhost preview and untrusted origins', async () => {
		const localReq = new Request('https://example.com/api/calendar/availability', {
			method: 'OPTIONS',
			headers: { Origin: 'http://localhost:4173' },
		});
		const ctx = createExecutionContext();
		const localRes = await worker.fetch(localReq, env, ctx);
		await waitOnExecutionContext(ctx);
		expect(localRes.headers.get('Access-Control-Allow-Origin')).toBe('http://localhost:4173');

		const otherReq = new Request('https://example.com/api/calendar/availability', {
			method: 'OPTIONS',
			headers: { Origin: 'https://evil.example.org' },
		});
		const otherRes = await SELF.fetch(otherReq);
		expect(otherRes.headers.get('Access-Control-Allow-Origin')).toBe('https://mhps-null.vercel.app');
	});

	it('validates date and returns fallback availability', async () => {
		const badRes = await SELF.fetch('https://example.com/api/calendar/availability?date=invalid');
		expect(badRes.status).toBe(400);

		const okRes = await SELF.fetch('https://example.com/api/calendar/availability?date=2026-12-15');
		expect(okRes.status).toBe(200);
		const body = await okRes.json();
		expect(body.timezone).toBe('Asia/Jakarta (WIB)');
		expect(Array.isArray(body.busySlots)).toBe(true);
	});

	it('rejects invalid booking hours and missing fields', async () => {
		const missingRes = await SELF.fetch('https://example.com/api/calendar/book', {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ name: 'Test' }),
		});
		expect(missingRes.status).toBe(400);

		const outOfWindowRes = await SELF.fetch('https://example.com/api/calendar/book', {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({
				name: 'Test',
				date: '2026-12-20',
				startTime: '06:00',
				endTime: '07:00',
			}),
		});
		expect(outOfWindowRes.status).toBe(400);
	});

	it('rejects GET / and handles contact POST validation', async () => {
		const getRes = await SELF.fetch('https://example.com/');
		expect(getRes.status).toBe(405);

		const badContact = await SELF.fetch('https://example.com/', {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ name: 'Test' }),
		});
		expect(badContact.status).toBe(400);

		const okContact = await SELF.fetch('https://example.com/', {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({
				name: 'Haris',
				email: 'haris@example.com',
				message: 'Hello from Vitest',
			}),
		});
		expect(okContact.status).toBe(200);
		expect(await okContact.json()).toEqual({ success: true });
	});
});
