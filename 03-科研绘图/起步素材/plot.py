"""用同目录的 data.csv 重绘起始图。只需 Python 3，运行后得到 base.svg。"""

import csv
from html import escape
from pathlib import Path


def read_counts(path):
    with path.open(encoding="utf-8-sig", newline="") as source:
        return [(int(row["通过门数"]), int(row["学生人数"])) for row in csv.DictReader(source)]


def label(x, y, content, size, color="#353c40", anchor="start", weight=400):
    return (
        f'<text x="{x}" y="{y}" font-size="{size}" font-weight="{weight}" '
        f'fill="{color}" text-anchor="{anchor}">{escape(str(content))}</text>'
    )


def save_svg(path, title, description, elements):
    fonts = "'PingFang SC', 'Microsoft YaHei', 'Noto Sans CJK SC', sans-serif"
    svg = [
        '<svg xmlns="http://www.w3.org/2000/svg" width="960" height="540" '
        'viewBox="0 0 960 540" role="img" aria-labelledby="title description">',
        f'<title id="title">{escape(title)}</title>',
        f'<desc id="description">{escape(description)}</desc>',
        '<rect width="960" height="540" fill="white"/>',
        f'<g font-family="{fonts}">',
        *elements,
        '</g></svg>',
    ]
    path.write_text("\n".join(svg), encoding="utf-8")


def draw_base(counts, output):
    total = sum(people for _, people in counts)
    title = "第一学期通过课程门数"
    left, right, top, bottom = 124, 900, 185, 400
    step = 250
    maximum = max(step, ((max(people for _, people in counts) + step - 1) // step) * step)
    elements = [
        f'<g id="heading">{label(63, 70, title, 35, "#21353d")}</g>',
        label(66, 112, f"第一学期恰好注册 6 门课的学生，共 {total} 人", 22, "#52656b"),
        label(68, 159, "学生人数（人）", 21, "#52656b"),
        '<g id="grid">',
    ]
    for tick in range(0, maximum + 1, step):
        y = bottom - (bottom - top) * tick / maximum
        elements.append(f'<line x1="{left}" x2="{right}" y1="{y}" y2="{y}" stroke="#c3c8c9"/>')
        elements.append(label(left - 12, y + 7, tick, 20, "#52656b", "end"))
    elements.append('</g>')

    spacing = (right - left) / len(counts)
    bar_width = spacing * .56
    for index, (courses, people) in enumerate(counts):
        x = left + spacing * (index + .5)
        height = (bottom - top) * people / maximum
        elements.append(f'<g id="passed-{courses}">')
        elements.append(
            f'<rect x="{x - bar_width / 2}" y="{bottom - height}" width="{bar_width}" '
            f'height="{height}" fill="#929a9e"/>'
        )
        elements.append(label(x, bottom - height - 9, people, 21, "#485a61", "middle"))
        elements.append(label(x, bottom + 35, f"{courses} 门", 22, "#354a53", "middle"))
        elements.append('</g>')

    elements.append(label(right, 480, "通过门数", 21, "#52656b", "end"))
    elements.append(label(65, 508, "Realinho 等（2021） · UCI 697 · CC BY 4.0", 17, "#53666c"))
    description = "，".join(f"通过 {courses} 门的有 {people} 人" for courses, people in counts)
    save_svg(output, title, f"第一学期恰好注册 6 门课的 {total} 名学生。{description}。", elements)


if __name__ == "__main__":
    folder = Path(__file__).resolve().parent
    draw_base(read_counts(folder / "data.csv"), folder / "base.svg")
