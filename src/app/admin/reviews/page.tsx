import ReviewPicker from "@/components/admin/ReviewPicker";
import { fetchGoogleReviews } from "@/lib/google-reviews.server";
import { getSelectedReviews } from "@/lib/queries";

export default async function AdminReviewsPage() {
  const [google, selected] = await Promise.all([fetchGoogleReviews(), getSelectedReviews()]);

  return (
    <div>
      <h1 className="font-playfair text-2xl font-bold text-neutral-900">Google Reviews</h1>
      <p className="mt-1 max-w-2xl text-sm text-neutral-600">
        Choose which reviews appear on the homepage under “Selected Google reviews”. Each one shows
        the stars its author gave. Google sends this site five reviews at most and decides which
        ones, so the list can change.
      </p>
      {google ? (
        <ReviewPicker reviews={google.reviews} saved={selected} />
      ) : (
        <p className="mt-6 rounded-xl bg-white p-5 text-sm text-neutral-700 shadow-sm">
          Google did not send any reviews just now. Please try again later. Your choice is safe.
        </p>
      )}
    </div>
  );
}
