// Minimal types for frappe-gantt 1.x (the package ships none).
declare module 'frappe-gantt' {
  export interface GanttTask {
    id: string
    name: string
    start: string
    end: string
    progress?: number
    dependencies?: string
    custom_class?: string
    color?: string
    color_progress?: string
    [key: string]: unknown
  }
  export interface PopupContext {
    task: GanttTask
    set_title: (html: string) => void
    set_subtitle: (html: string) => void
    set_details: (html: string) => void
  }
  export interface GanttOptions {
    view_mode?: 'Day' | 'Week' | 'Month' | 'Year'
    readonly?: boolean
    popup_on?: 'click' | 'hover'
    popup?: (ctx: PopupContext) => void
    on_double_click?: (task: GanttTask) => void
    today_button?: boolean
    view_mode_select?: boolean
    scroll_to?: 'today' | 'start' | 'end' | string | null
    bar_height?: number
    padding?: number
    container_height?: number | 'auto'
    infinite_padding?: boolean
    lines?: 'both' | 'vertical' | 'horizontal' | 'none'
    [key: string]: unknown
  }
  export default class Gantt {
    constructor(wrapper: HTMLElement | string, tasks: GanttTask[], options?: GanttOptions)
    change_view_mode(mode?: string, maintain_pos?: boolean): void
    refresh(tasks: GanttTask[]): void
  }
}
