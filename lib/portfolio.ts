export const portfolioProjects = [{
  slug: "oatle-kids",
  name: "Oatle Kids",
  logo: { src: "/work/oatle-kids/wordmark.webp", width: 1200, height: 675 },
  category: "Flagship software product",
  headline: "Learning through play",
  description: "An interactive early childhood learning platform for children aged 2–7, with more than 75 activities that support school readiness.",
  liveUrl: "https://www.oatlekids.co.za/",
  facts: [
    { value: "75+", label: "Educational activities" },
    { value: "2–7", label: "Ages served" },
    { value: "Web app", label: "Phone, tablet and desktop" },
  ],
  screenshots: [
    {
      src: "/work/oatle-kids/feed-the-animal.webp",
      width: 1440,
      height: 702,
      title: "Feed the Animal",
      description: "Desktop view of a Little Explorers activity that asks children to choose the right food for an animal.",
      alt: "A dog sits beside a basket containing a bone and a fish in a green landscape.",
    },
    {
      src: "/work/oatle-kids/alphabet-tracing.webp",
      width: 375,
      height: 822,
      title: "Trace the alphabet",
      description: "Phone view of Writing Adventure, with letter guides and several drawing tools.",
      alt: "Uppercase A and lowercase a on a lined tracing canvas above a row of drawing tools.",
    },
    {
      src: "/work/oatle-kids/animal-homes.webp",
      width: 390,
      height: 822,
      title: "Animal Homes",
      description: "Phone view of a matching activity in which children find each animal’s home.",
      alt: "A dog on a green hillside below a doghouse and a basket.",
    },
  ],
  scope: [
    { title: "Product design and development", body: "We designed and built a learning product that gives children age-appropriate ways to explore letters, words and numbers at their own pace." },
    { title: "UI/UX and responsive development", body: "We designed distinct adventures for ages 2–3 and 4–7 and adapted the experience for phones, tablets and desktop browsers." },
    { title: "Interactive learning", body: "Children practise reading through letter recognition and word building, writing through tracing and sentence activities, and mathematics through counting, shapes and simple arithmetic." },
    { title: "Authentication and subscriptions", body: "We built parent sign-in, child profiles and subscription management to support individual and family access." },
    { title: "Beta testing and launch", body: "We took the product through beta testing and launched it as a live web application for families." },
  ],
}];

export function caseStudyPath(slug: string) {
  return `/work/${slug}`;
}
