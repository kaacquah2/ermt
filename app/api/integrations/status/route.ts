/**
 * Integration Status API
 * 
 * Returns the current integration mode and provider information
 * for all external integrations. Used by UI to display mode badges.
 */

import { NextResponse } from "next/server"
import { getShippingProviderInfo } from "@/lib/integrations/shipping/shipping.service"
import { getPaymentProviderInfo } from "@/lib/integrations/payment/payment.service"
import { getGovernmentProviderInfo } from "@/lib/integrations/government/government.service"
import { db } from "@/lib/proxy"
import { systemSettings } from "@/lib/db/schema"
import { inArray } from "drizzle-orm"

export async function GET() {
  try {
    const shipping = getShippingProviderInfo()
    const payment = getPaymentProviderInfo()
    const government = getGovernmentProviderInfo()

    // DB-backed integration configuration (even if empty)
    const keys = [
      "integration_shipping",
      "integration_payment",
      "integration_government",
      "integration_calendar",
    ]
    const settingsRows = await db
      .select({ key: systemSettings.key, value: systemSettings.value })
      .from(systemSettings)
      .where(inArray(systemSettings.key, keys))

    const settings = Object.fromEntries(settingsRows.map((r) => [r.key, r.value]))

    return NextResponse.json({
      integrations: {
        shipping,
        payment,
        government,
      },
      settings,
      overallMode: shipping.isMockMode || payment.isMockMode || government.isMockMode 
        ? 'Sandbox' 
        : 'Production',
    })
  } catch (error) {
    console.error('Error fetching integration status:', error)
    return NextResponse.json(
      { error: 'Failed to fetch integration status' },
      { status: 500 }
    )
  }
}
