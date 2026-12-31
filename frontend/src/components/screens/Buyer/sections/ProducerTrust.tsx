import { Check, Star } from "lucide-react";
import { producerProfile } from "../data/producers";
import { t } from "@/i18n";

function ago(days: number) {
  if (days <= 1) return t("buyer.producerTrust.yesterday");
  if (days < 14) return t("buyer.producerTrust.daysAgo", { days });
  return t("buyer.producerTrust.weeksAgo", { days: Math.round(days / 7) });
}

function Stars({ rating, size = 13 }: { rating: number; size?: number }) {
  return (
    <span className="bu-stars" aria-label={t("buyer.producerTrust.outOf5", { rating })}>
      {[1, 2, 3, 4, 5].map((index) => (
        <Star key={index} size={size} className={index <= rating + 0.25 ? "bu-star" : "bu-star bu-star--off"} aria-hidden="true" />
      ))}
    </span>
  );
}

/** Compact line for a supply card: rating, on-time share, verified tick. */
export function ProducerBadge({ name }: { name: string }) {
  const profile = producerProfile(name);
  if (!profile) return null;
  return (
    <span className="bu-trust-line">
      <Star size={12} className="bu-star" aria-hidden="true" />
      {t("buyer.producerTrust.onTime", { rating: profile.rating.toFixed(1), onTimeRate: profile.onTimeRate })}
      {profile.verified && (
        <span className="bu-verified" title={t("buyer.producerTrust.businessRegistrationCheckedFarmora")}>
          <Check size={12} aria-hidden="true" /> {t("buyer.producerTrust.verified")}
        </span>
      )}
    </span>
  );
}

/** Who grows the batch and how they have delivered before. */
export function ProducerCard({ name, region, distanceKm }: { name: string; region: string; distanceKm?: number }) {
  const profile = producerProfile(name);

  return (
    <section className="ph-card bu-trust" aria-labelledby="producer-title">
      <div>
        <h2 id="producer-title">
          {name}
          {profile?.verified && (
            <span className="bu-trust-tick" title={t("buyer.producerTrust.businessRegistrationCheckedFarmora")}>
              <Check size={11} strokeWidth={3} aria-label={t("buyer.producerTrust.verifiedBusiness")} />
            </span>
          )}
        </h2>
        <p className="bu-trust-where">
          {region}
          {distanceKm !== undefined && t("buyer.producerTrust.kmAway", { distanceKm })}
        </p>
      </div>

      {!profile ? (
        <p className="bu-trust-note">{t("buyer.producerTrust.newFarmoraNoCompletedOrdersYet")}</p>
      ) : (
        <>
          <dl className="bu-trust-row">
            <div>
              <dd>
                {profile.rating.toFixed(1)} <Star size={13} className="bu-star" aria-hidden="true" />
              </dd>
              <dt>{t("buyer.producerTrust.ratingCountRatings", { ratingCount: profile.ratingCount })}</dt>
            </div>
            <div>
              <dd className={profile.onTimeRate < 90 ? "bu-trust-low" : undefined}>{profile.onTimeRate}%</dd>
              <dt>{t("buyer.producerTrust.onTimeInline")}</dt>
            </div>
            <div>
              <dd>{profile.completedOrders}</dd>
              <dt>{t("buyer.common.orders")}</dt>
            </div>
          </dl>

          <ul className="bu-trust-facts">
            <li>
              <span>{t("buyer.producerTrust.fullQuantityDelivered")}</span>
              <span className={profile.fulfilmentRate < 95 ? "bu-trust-low" : undefined}>{profile.fulfilmentRate}%</span>
            </li>
            <li>
              <span>{t("buyer.producerTrust.gradeMatchedOnArrival")}</span>
              <span className={profile.gradeAccuracy < 90 ? "bu-trust-low" : undefined}>{profile.gradeAccuracy}%</span>
            </li>
            <li>
              <span>{t("buyer.producerTrust.usuallyConfirmsResult")}</span>
              <span>{profile.responseHours} h</span>
            </li>
            <li>
              <span>{t("buyer.producerTrust.problemsLast90Days")}</span>
              <span className={profile.recentIssues > 0 ? "bu-trust-low" : undefined}>{profile.recentIssues}</span>
            </li>
            <li>
              <span>{t("common.certifications")}</span>
              <span>{profile.certifications.length > 0 ? profile.certifications.join(", ") : t("common.none")}</span>
            </li>
            <li>
              <span>{t("common.onFarmoraSince")}</span>
              <span>{profile.memberSince}</span>
            </li>
          </ul>

          {!profile.verified && <p className="bu-trust-warn">{t("buyer.producerTrust.businessRegistrationNotCheckedYet")}</p>}

          {profile.reviews.length > 0 && (
            <div className="bu-trust-reviews">
              <h3>{t("buyer.producerTrust.reviews")}</h3>
              <ul>
                {profile.reviews.map((review) => (
                  <li key={`${review.buyer}-${review.daysAgo}`}>
                    <div className="bu-trust-review-head">
                      <span>{review.buyer}</span>
                      <span className="bu-trust-soft">{ago(review.daysAgo)}</span>
                    </div>
                    <Stars rating={review.rating} size={11} />
                    <p>{review.text}</p>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </>
      )}
    </section>
  );
}
