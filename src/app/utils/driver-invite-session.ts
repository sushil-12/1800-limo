/**
 * Login started from a driver invite link (/login/driver/<inviteCode>), carried
 * from the login page to the OTP page. Kept in sessionStorage so an OTP page
 * refresh still accepts the invite.
 */
export interface DriverInviteSession {
	inviteToken: string;
	/** login-otp payload, reused to resend the OTP. Holds no recaptcha token. */
	loginPayload: any;
}

const STORAGE_KEY = 'driver_invite_login';

export function saveDriverInviteSession(session: DriverInviteSession): void {
	sessionStorage.setItem(STORAGE_KEY, JSON.stringify(session));
}

export function getDriverInviteSession(): DriverInviteSession | null {
	try {
		const session = JSON.parse(sessionStorage.getItem(STORAGE_KEY));
		return session?.inviteToken ? session : null;
	} catch {
		return null;
	}
}

export function clearDriverInviteSession(): void {
	sessionStorage.removeItem(STORAGE_KEY);
}
