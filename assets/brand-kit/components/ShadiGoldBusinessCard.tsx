import { ShadiGoldPrimaryEmblem, ShadiGoldPersianMark, ShadiGoldDivider } from './ShadiGoldLogos';
import { InstagramIcon, LocationPinIcon, PhoneIcon } from './ShadiGoldIcons';

export function ShadiGoldBusinessCard() {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-4xl">
      <div className="rounded-xl bg-[#18472E] p-8 text-[#F2DE9B] flex flex-col items-center justify-between aspect-[1.68/1]">
        <ShadiGoldPrimaryEmblem colorway="gold-foil" className="w-56" />
        <a
          href="https://instagram.com/shadi__goldgallery"
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-2 text-sm tracking-wide hover:opacity-85"
        >
          <InstagramIcon size={16} />
          <span>shadi__goldgallery</span>
        </a>
      </div>

      <div dir="rtl" className="rounded-xl overflow-hidden grid grid-cols-[1.05fr_1.3fr] aspect-[1.68/1] border border-[#DED7C9]">
        <div className="bg-[#18472E] text-[#F8F6F1] p-5 flex flex-col items-center justify-center text-center gap-3">
          <ShadiGoldPersianMark colorway="gold-foil" className="w-36" />
          <ShadiGoldDivider colorway="gold-foil" className="w-32" />
          <div className="text-xs leading-relaxed">
            <p>ساخت و طراحی</p>
            <p>بروزترین طلا و جواهرات</p>
            <p>کادویی و فانتزی</p>
          </div>
        </div>
        <div className="bg-[#F8F6F1] text-[#142019] p-5 flex flex-col justify-end gap-2 text-xs leading-relaxed">
          <p className="flex items-start gap-2">
            <LocationPinIcon size={15} color="#18472E" className="shrink-0 mt-0.5" />
            <span>تبریز، نصف راه، کوی اشکان<br />مجتمع کوه نور، طبقه منفی یک، پلاک ۴۰</span>
          </p>
          <p className="flex items-center gap-2 font-medium">
            <PhoneIcon size={15} color="#18472E" className="shrink-0" />
            <span dir="ltr">۰۹۱۴ ۹۱۴ ۵۹۴۲</span>
            <span>"رنجبر خطیب"</span>
          </p>
        </div>
      </div>
    </div>
  );
}
