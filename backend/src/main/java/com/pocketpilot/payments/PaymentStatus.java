package com.pocketpilot.payments;

/**
 * Standard payment lifecycle states conforming to Section 4:
 * CREATED -> QUOTED -> AUTHORISED -> PROCESSING -> COMPLETED
 * Terminal alternative outcomes: FAILED, CANCELLED, EXPIRED, REVERSED, REFUNDED
 */
public enum PaymentStatus {
    CREATED,
    QUOTED,
    AUTHORISED,
    PROCESSING,
    COMPLETED,
    FAILED,
    CANCELLED,
    EXPIRED,
    REVERSED,
    REFUNDED
}
