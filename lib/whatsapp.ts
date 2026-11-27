const businessNumber = "27797532581";

export function whatsappEnquiry(message = "Hi Oatle Technologies! I’d like to ask a question about your services.") {
  return `https://wa.me/${businessNumber}?text=${encodeURIComponent(message)}`;
}
