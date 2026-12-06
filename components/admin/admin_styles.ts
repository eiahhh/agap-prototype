// Shared classes for the Super Admin screens (values from the Figma "SA - USER MANAGEMENT" frames).

export const admin_card_class =
    "rounded-[10px] border-[0.8px] border-agap-line bg-white drop-shadow-[0_10px_17.5px_rgba(30,72,48,0.06)]";

export const eyebrow_class = "text-[10px] font-semibold uppercase leading-[15px] tracking-[1px] text-agap-500";

export const page_title_class = "pt-1 text-4xl font-normal leading-[43.2px] tracking-[-1.08px] text-agap-ink";

export const page_subtitle_class = "pt-1.5 text-sm leading-[21px] text-agap-muted";

const button_base =
    "inline-flex items-center justify-center gap-[9px] rounded-[10px] text-[11px] font-semibold leading-[16.5px] outline-none transition " +
    "focus-visible:ring-2 focus-visible:ring-offset-1 disabled:cursor-not-allowed disabled:opacity-70";

export const admin_primary_button_class =
    `${button_base} bg-agap-700 px-4 py-[11px] text-white drop-shadow-[0_7px_10px_rgba(27,94,59,0.18)] hover:bg-agap-900 focus-visible:ring-agap-700/40`;

export const admin_outline_button_class =
    `${button_base} border-[0.8px] border-agap-300 bg-white px-4 py-[11px] text-agap-700 hover:border-agap-700 focus-visible:ring-agap-700/30`;

export const admin_danger_button_class =
    `${button_base} bg-agap-danger-soft px-4 py-[11px] text-agap-danger hover:bg-[#ffe3e3] focus-visible:ring-agap-danger/30`;

// Smaller paddings for buttons inside table rows.
export const row_button_padding = "!px-3 !py-2";

export const admin_input_class =
    "h-[40.1px] w-full rounded-[10px] border-[0.8px] border-agap-line bg-agap-field px-3 text-[11px] text-agap-ink outline-none transition " +
    "placeholder:text-agap-ink/50 focus:border-agap-700 focus:ring-2 focus:ring-agap-700/15";

export const admin_select_class = `${admin_input_class} appearance-none bg-[url(/users/icon_chevron_down.svg)] bg-[length:10px_6px] bg-[position:right_14px_center] bg-no-repeat pl-4 pr-9`;

export const admin_label_class = "text-[10px] leading-[15px] text-agap-muted";

export const admin_error_class = "mt-1.5 text-[10px] leading-[15px] text-agap-danger";

export const admin_error_border_class = "border-agap-danger focus:border-agap-danger focus:ring-agap-danger/15";
