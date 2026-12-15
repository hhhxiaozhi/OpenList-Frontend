import {
  lazy,
  createEffect,
  createMemo,
  onCleanup,
  Switch,
  Match,
  on,
} from "solid-js"
import { layout } from "~/store"
import { ContextMenu } from "./context-menu"
import { Pager } from "./Pager"
import { useLink, useT } from "~/hooks"
import { objStore, local, State } from "~/store"
import { ObjType } from "~/types"
import { bus } from "~/utils"
import lightGallery from "lightgallery"
import lgThumbnail from "lightgallery/plugins/thumbnail"
import lgZoom from "lightgallery/plugins/zoom"
import lgRotate from "lightgallery/plugins/rotate"
import lgAutoplay from "lightgallery/plugins/autoplay"
import lgFullscreen from "lightgallery/plugins/fullscreen"
import "lightgallery/css/lightgallery-bundle.css"
import { LightGallery } from "lightgallery/lightgallery"
import { Search } from "./Search"

const ListLayout = lazy(() => import("./List"))
const GridLayout = lazy(() => import("./Grid"))
const ImageLayout = lazy(() => import("./Images"))

// 画廊实例放在模块级：列表刷新（如上传完成后的刷新）会卸载并重新挂载 Folder 组件，
// 放在组件内会让查看中的画廊在卸载时被销毁，看起来像整页刷新
let dynamicGallery: LightGallery | undefined
// 查看期间列表发生变化时置位，关闭后下次打开按最新列表重建
let galleryStale = false

const Folder = () => {
  const { rawLink } = useLink()
  const images = createMemo(() =>
    objStore.objs.filter((obj) => obj.type === ObjType.IMAGE),
  )

  const initGallery = () => {
    dynamicGallery = lightGallery(document.createElement("div"), {
      addClass: "lightgallery-container",
      dynamic: true,
      thumbnail: local["show_gallery_thumbnails"] === "visible",
      plugins: [lgZoom, lgThumbnail, lgRotate, lgAutoplay, lgFullscreen],
      dynamicEl: images().map((obj) => {
        const raw = rawLink(obj, true)
        return {
          src: raw,
          thumb: obj.thumb === "" ? raw : obj.thumb,
          subHtml: `<h4>${obj.name}</h4>`,
        }
      }),
    })
  }
  createEffect(
    on([images, () => local["show_gallery_thumbnails"]], () => {
      if (dynamicGallery?.lgOpened) {
        // 查看中的画廊不销毁，只标记过期；关闭后下次打开时按最新列表重建
        galleryStale = true
      } else {
        dynamicGallery?.destroy()
        dynamicGallery = undefined
        galleryStale = false
      }
    }),
  )
  bus.on("gallery", (name) => {
    if (!dynamicGallery || galleryStale) {
      dynamicGallery?.destroy()
      dynamicGallery = undefined
      galleryStale = false
      initGallery()
    }
    dynamicGallery?.openGallery(images().findIndex((obj) => obj.name === name))
  })
  onCleanup(() => {
    bus.off("gallery")
    // 仅因列表刷新（FetchingObjs）而卸载时保留查看中的画廊；
    // 离开文件夹页面（打开文件、切换页面等）仍照旧销毁
    if (dynamicGallery && objStore.state !== State.FetchingObjs) {
      dynamicGallery.destroy()
      dynamicGallery = undefined
      galleryStale = false
    }
  })
  const t = useT()
  return (
    <>
      <Switch>
        <Match when={layout() === "list"}>
          <ListLayout />
        </Match>
        <Match when={layout() === "grid"}>
          <GridLayout />
        </Match>
        <Match when={layout() === "image"}>
          <ImageLayout images={images()} />
        </Match>
      </Switch>
      <Pager />
      <Search />
      <ContextMenu />
    </>
  )
}

export default Folder
