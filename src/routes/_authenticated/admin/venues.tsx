import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import {
  adminVenues,
  adminUpdateVenue,
  adminCreateVenue,
  adminDeleteVenue,
  adminAddVenuePhoto,
  adminSetVenueImages,
} from "@/lib/admin-venues.functions";
import { Plus, Upload, Trash2, Star, X } from "lucide-react";

export const Route = createFileRoute("/_authenticated/admin/venues")({
  component: AdminVenues,
});

const emptyVenue = {
  name: "",
  sport: "Football",
  city: "Kasaragod",
  address: "",
  description: "",
  price_per_hour: 0,
  night_price_per_hour: 0,
  open_time: "06:00",
  close_time: "23:00",
  status: "approved",
  tags: [] as string[],
  amenities: [] as string[],
  latitude: null as number | null,
  longitude: null as number | null,
};

function AdminVenues() {
  const qc = useQueryClient();
  const listFn = useServerFn(adminVenues);
  const { data: venues = [] } = useQuery({ queryKey: ["admin-venues"], queryFn: () => listFn() });
  const [q, setQ] = useState("");
  const [editing, setEditing] = useState<any | null>(null);

  const filtered = venues.filter((v: any) =>
    `${v.name} ${v.sport} ${v.city}`.toLowerCase().includes(q.toLowerCase()),
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-3 items-center">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search venues" className="field flex-1 min-w-[200px]" />
        <button onClick={() => setEditing({ ...emptyVenue })} className="btn-primary">
          <Plus className="w-4 h-4" /> Add venue
        </button>
      </div>

      <div className="grid gap-3">
        {filtered.map((v: any) => (
          <div key={v.id} className="card-surface p-4 flex flex-wrap items-center gap-4">
            <img src={v.images?.[0]} alt="" className="w-16 h-16 rounded-lg object-cover bg-white/5" />
            <div className="flex-1 min-w-[160px]">
              <div className="font-display font-semibold">{v.name}</div>
              <div className="text-xs text-muted-2">{v.sport} · {v.city} · {v.images?.length ?? 0} photos</div>
            </div>
            <div className="text-sm">
              <div className="text-g font-semibold">₹{Number(v.price_per_hour).toLocaleString("en-IN")} day</div>
              <div className="text-muted-2 text-xs">₹{Number(v.night_price_per_hour ?? v.price_per_hour).toLocaleString("en-IN")} night</div>
            </div>
            <span className="text-[11px] uppercase tracking-wider px-2 py-1 rounded bg-white/5 text-muted-2">{v.status}</span>
            <button onClick={() => setEditing(v)} className="px-3 py-2 rounded-lg bg-white/5 text-sm hover:bg-white/10">Edit</button>
          </div>
        ))}
        {filtered.length === 0 && <div className="card-surface p-8 text-center text-muted-2">No venues found.</div>}
      </div>

      {editing && (
        <VenueEditor
          venue={editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            qc.invalidateQueries({ queryKey: ["admin-venues"] });
          }}
        />
      )}
    </div>
  );
}

function VenueEditor({ venue, onClose, onSaved }: { venue: any; onClose: () => void; onSaved: () => void }) {
  const qc = useQueryClient();
  const updateFn = useServerFn(adminUpdateVenue);
  const createFn = useServerFn(adminCreateVenue);
  const deleteFn = useServerFn(adminDeleteVenue);
  const addPhotoFn = useServerFn(adminAddVenuePhoto);
  const setImagesFn = useServerFn(adminSetVenueImages);
  const fileRef = useRef<HTMLInputElement>(null);
  const [form, setForm] = useState<any>({ ...venue });
  const [images, setImages] = useState<string[]>(venue.images ?? []);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const isNew = !venue.id;

  const set = (k: string, v: any) => setForm((f: any) => ({ ...f, [k]: v }));

  async function save() {
    setSaving(true);
    try {
      const payload = {
        name: form.name,
        sport: form.sport,
        city: form.city,
        address: form.address,
        description: form.description ?? "",
        price_per_hour: Number(form.price_per_hour) || 0,
        night_price_per_hour: form.night_price_per_hour === "" || form.night_price_per_hour == null ? null : Number(form.night_price_per_hour),
        open_time: String(form.open_time).slice(0, 5),
        close_time: String(form.close_time).slice(0, 5),
        status: form.status,
        tags: form.tags ?? [],
        amenities: form.amenities ?? [],
        latitude: form.latitude == null || form.latitude === "" ? null : Number(form.latitude),
        longitude: form.longitude == null || form.longitude === "" ? null : Number(form.longitude),
      };
      if (isNew) await createFn({ data: payload });
      else await updateFn({ data: { id: venue.id, ...payload } });
      toast.success(isNew ? "Venue created" : "Venue updated");
      onSaved();
    } catch (e: any) {
      toast.error(e?.message ?? "Could not save venue");
    } finally {
      setSaving(false);
    }
  }

  async function upload(files: FileList | null) {
    if (!files?.length || isNew) return;
    setUploading(true);
    try {
      for (const file of Array.from(files)) {
        const ext = file.name.split(".").pop()?.toLowerCase() ?? "jpg";
        const path = `${venue.id}/${crypto.randomUUID()}.${ext}`;
        const { error } = await supabase.storage.from("venue-photos").upload(path, file, {
          cacheControl: "31536000",
          upsert: false,
        });
        if (error) throw new Error(error.message);
        const res = await addPhotoFn({ data: { venueId: venue.id, path } });
        setImages(res.images);
      }
      toast.success("Photos uploaded");
      qc.invalidateQueries({ queryKey: ["admin-venues"] });
    } catch (e: any) {
      toast.error(e?.message ?? "Upload failed");
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  async function saveImages(next: string[]) {
    setImages(next);
    try {
      await setImagesFn({ data: { venueId: venue.id, images: next } });
      qc.invalidateQueries({ queryKey: ["admin-venues"] });
    } catch (e: any) {
      toast.error(e?.message ?? "Could not update photos");
    }
  }

  async function remove() {
    if (!confirm(`Delete ${venue.name}? This cannot be undone.`)) return;
    try {
      await deleteFn({ data: { id: venue.id } });
      toast.success("Venue deleted");
      onSaved();
    } catch (e: any) {
      toast.error(e?.message ?? "Could not delete venue");
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm overflow-y-auto p-4 sm:p-8" onClick={onClose}>
      <div className="max-w-3xl mx-auto card-surface p-6" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-5">
          <h2 className="font-display text-2xl font-bold">{isNew ? "New venue" : form.name}</h2>
          <button onClick={onClose} className="text-muted-2 hover:text-white"><X className="w-5 h-5" /></button>
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <Field label="Name"><input className="field w-full" value={form.name} onChange={(e) => set("name", e.target.value)} /></Field>
          <Field label="Sport"><input className="field w-full" value={form.sport} onChange={(e) => set("sport", e.target.value)} /></Field>
          <Field label="City"><input className="field w-full" value={form.city} onChange={(e) => set("city", e.target.value)} /></Field>
          <Field label="Status">
            <select className="field w-full" value={form.status} onChange={(e) => set("status", e.target.value)}>
              <option value="approved">approved</option>
              <option value="pending">pending</option>
              <option value="rejected">rejected</option>
            </select>
          </Field>
          <Field label="Address" wide><input className="field w-full" value={form.address} onChange={(e) => set("address", e.target.value)} /></Field>
          <Field label="Description" wide>
            <textarea className="field w-full min-h-24" value={form.description ?? ""} onChange={(e) => set("description", e.target.value)} />
          </Field>
          <Field label="Day price ₹/hour"><input type="number" className="field w-full" value={form.price_per_hour} onChange={(e) => set("price_per_hour", e.target.value)} /></Field>
          <Field label="Night price ₹/hour"><input type="number" className="field w-full" value={form.night_price_per_hour ?? ""} onChange={(e) => set("night_price_per_hour", e.target.value)} /></Field>
          <Field label="Opens"><input type="time" className="field w-full" value={String(form.open_time).slice(0, 5)} onChange={(e) => set("open_time", e.target.value)} /></Field>
          <Field label="Closes"><input type="time" className="field w-full" value={String(form.close_time).slice(0, 5)} onChange={(e) => set("close_time", e.target.value)} /></Field>
          <Field label="Latitude"><input className="field w-full" value={form.latitude ?? ""} onChange={(e) => set("latitude", e.target.value)} /></Field>
          <Field label="Longitude"><input className="field w-full" value={form.longitude ?? ""} onChange={(e) => set("longitude", e.target.value)} /></Field>
          <Field label="Tags (comma separated)" wide>
            <input className="field w-full" value={(form.tags ?? []).join(", ")} onChange={(e) => set("tags", e.target.value.split(",").map((s) => s.trim()).filter(Boolean))} />
          </Field>
          <Field label="Amenities (comma separated)" wide>
            <input className="field w-full" value={(form.amenities ?? []).join(", ")} onChange={(e) => set("amenities", e.target.value.split(",").map((s) => s.trim()).filter(Boolean))} />
          </Field>
        </div>

        {!isNew && (
          <div className="mt-6">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-display font-semibold">Photos</h3>
              <button onClick={() => fileRef.current?.click()} disabled={uploading} className="px-3 py-2 rounded-lg bg-white/5 text-sm flex items-center gap-2 hover:bg-white/10">
                <Upload className="w-4 h-4" /> {uploading ? "Uploading…" : "Upload"}
              </button>
              <input ref={fileRef} type="file" accept="image/*" multiple hidden onChange={(e) => upload(e.target.files)} />
            </div>
            <div className="grid grid-cols-3 sm:grid-cols-5 gap-3">
              {images.map((src, i) => (
                <div key={src} className="relative group rounded-lg overflow-hidden border border-white/10">
                  <img src={src} alt="" className="w-full h-24 object-cover" />
                  {i === 0 && <span className="absolute top-1 left-1 text-[10px] bg-g text-d0 px-1.5 py-0.5 rounded font-semibold">Cover</span>}
                  <div className="absolute inset-x-0 bottom-0 flex justify-between p-1 bg-black/60 opacity-0 group-hover:opacity-100 transition">
                    <button title="Make cover" onClick={() => saveImages([src, ...images.filter((s) => s !== src)])} className="text-white/80 hover:text-g"><Star className="w-4 h-4" /></button>
                    <button title="Delete" onClick={() => saveImages(images.filter((s) => s !== src))} className="text-white/80 hover:text-red-400"><Trash2 className="w-4 h-4" /></button>
                  </div>
                </div>
              ))}
              {images.length === 0 && <p className="text-muted-2 text-sm col-span-full">No photos yet.</p>}
            </div>
          </div>
        )}

        <div className="flex items-center justify-between gap-3 mt-8">
          {!isNew ? (
            <button onClick={remove} className="text-sm text-red-400 hover:text-red-300">Delete venue</button>
          ) : <span />}
          <div className="flex gap-3">
            <button onClick={onClose} className="px-4 py-2 rounded-lg bg-white/5 text-sm">Cancel</button>
            <button onClick={save} disabled={saving} className="btn-primary">{saving ? "Saving…" : "Save"}</button>
          </div>
        </div>
        {isNew && <p className="text-xs text-muted-2 mt-3">Save the venue first, then reopen it to upload photos.</p>}
      </div>
    </div>
  );
}

function Field({ label, children, wide }: any) {
  return (
    <label className={`block ${wide ? "sm:col-span-2" : ""}`}>
      <span className="block text-[11px] uppercase tracking-widest text-muted-2 mb-1">{label}</span>
      {children}
    </label>
  );
}
