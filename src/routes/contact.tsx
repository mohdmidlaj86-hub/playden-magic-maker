import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Mail, Phone, MapPin } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/contact")({
  head: () => ({ meta: [
    { title: "Contact PlayDen" },
    { name: "description", content: "Get in touch with the PlayDen team. Support, partnerships, and general inquiries." },
    { property: "og:title", content: "Contact PlayDen" },
    { property: "og:description", content: "We're here to help." },
  ] }),
  component: Contact,
});

function Contact() {
  const [name, setName] = useState(""); const [email, setEmail] = useState(""); const [msg, setMsg] = useState("");
  return (
    <div className="max-w-5xl mx-auto px-6 py-16 grid lg:grid-cols-2 gap-10">
      <div>
        <h1 className="font-display text-4xl font-bold mb-4">Get in touch</h1>
        <p className="text-muted-2 mb-8">Questions, feedback, or want to list your venue? We'd love to hear from you.</p>
        <div className="space-y-4">
          <a href="mailto:midlu007ksd@gmail.com" className="card-surface p-4 flex items-center gap-3 hover:border-g/40 transition"><Mail className="w-5 h-5 text-g" /> midlu007ksd@gmail.com</a>
          <a href="tel:+917012118873" className="card-surface p-4 flex items-center gap-3 hover:border-g/40 transition"><Phone className="w-5 h-5 text-g" /> +91 7012118873</a>
          <div className="card-surface p-4 flex items-center gap-3"><MapPin className="w-5 h-5 text-g" /> kasaragod,kerala,india</div>
        </div>
      </div>
      <form onSubmit={(e) => { e.preventDefault(); window.location.href = `mailto:midlu007ksd@gmail.com?subject=${encodeURIComponent(`From ${name}`)}&body=${encodeURIComponent(msg + "\n\n" + email)}`; toast.success("Opening your mail app..."); }} className="card-surface p-6 space-y-3">
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name" required maxLength={100} className="input-dark" />
        <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Your email" required className="input-dark" />
        <textarea value={msg} onChange={(e) => setMsg(e.target.value)} placeholder="Your message" rows={5} required maxLength={1000} className="input-dark" />
        <button className="btn-primary w-full">Send message</button>
      </form>
    </div>
  );
}