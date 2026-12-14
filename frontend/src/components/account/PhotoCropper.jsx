import { useRef, useState } from 'react'
import { Alert, Button, Form, Modal } from 'react-bootstrap'
import {
  PHOTO_OUTPUT_SIZE,
  cropToBlob,
  cropWindow,
  drawCrop,
  photoFileError,
} from '../../features/account/photoCrop'

/**
 * Client-side photo crop (flow 7: "client-side crop ≤2 MB, server
 * authoritative"): pick a file → drag + zoom a square window over the
 * preview → the crop is drawn to a 256 px square JPEG and uploaded. The
 * server re-validates type + size on arrival — the crop is a courtesy, not
 * the rule.
 *
 * @param {object} props
 * @param {boolean} props.open
 * @param {() => void} props.onClose
 * @param {(file: Blob) => Promise<void>} props.onSave Receives the cropped
 *   JPEG; resolves when the upload settles (the modal closes on success).
 * @returns {JSX.Element}
 */
export default function PhotoCropper({ open, onClose, onSave }) {
  const [file, setFile] = useState(null)
  const [image, setImage] = useState(null)
  const [zoom, setZoom] = useState(1)
  const [centre, setCentre] = useState({ x: 0.5, y: 0.5 })
  const [fileError, setFileError] = useState(null)
  const [saving, setSaving] = useState(false)
  const previewRef = useRef(null)

  function reset() {
    setFile(null)
    setImage(null)
    setZoom(1)
    setCentre({ x: 0.5, y: 0.5 })
    setFileError(null)
    setSaving(false)
  }

  function handleFile(event) {
    const chosen = event.target.files?.[0]
    event.target.value = '' // allow re-picking the same file after an error
    const error = chosen ? photoFileError(chosen) : 'Choose a photo to upload.'
    setFileError(error)
    if (error) {
      setFile(null)
      setImage(null)
      return
    }
    setFile(chosen)
    setZoom(1)
    setCentre({ x: 0.5, y: 0.5 })
    const url = URL.createObjectURL(chosen)
    const element = new Image()
    element.onload = () => setImage(element)
    element.src = url
  }

  /** Drag on the preview moves the crop centre (0..1 of the free space). */
  function handleDrag(event) {
    const box = previewRef.current?.getBoundingClientRect()
    if (!box || !file) return
    setCentre({
      x: Math.min(1, Math.max(0, (event.clientX - box.left) / box.width)),
      y: Math.min(1, Math.max(0, (event.clientY - box.top) / box.height)),
    })
  }

  async function save() {
    if (!image) return
    setSaving(true)
    try {
      const window = cropWindow(image, zoom, centre)
      const canvas = drawCrop(image, window, PHOTO_OUTPUT_SIZE)
      const blob = await cropToBlob(canvas)
      await onSave(blob)
      reset()
      onClose()
    } catch (error) {
      setFileError(error.message ?? 'Upload failed — try again.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal show={open} onHide={() => { reset(); onClose() }} centered>
      <Modal.Header closeButton>
        <Modal.Title>Profile photo</Modal.Title>
      </Modal.Header>
      <Modal.Body>
        {!file && (
          <Form.Group>
            <Form.Label htmlFor="photo-file">Choose a photo</Form.Label>
            <Form.Control
              id="photo-file"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleFile}
            />
            <Form.Text muted>
              JPG, PNG or WebP, up to 2 MB. We crop it to a square.
            </Form.Text>
          </Form.Group>
        )}
        {fileError && (
          <Alert variant="danger" className="mt-2" role="alert">
            {fileError}
          </Alert>
        )}
        {file && (
          <>
            <div
              ref={previewRef}
              role="application"
              aria-label="Photo preview — drag to position the crop"
              className="hg-crop-preview mx-auto rounded"
              style={{
                width: '16rem',
                height: '16rem',
                backgroundImage: `url(${file ? image?.src : ''})`,
                backgroundSize: 'cover',
                backgroundPosition: `${centre.x * 100}% ${centre.y * 100}%`,
                cursor: 'move',
                touchAction: 'none',
              }}
              onMouseDown={(down) => {
                down.preventDefault()
                handleDrag(down)
                const move = (moveEvent) => handleDrag(moveEvent)
                const up = () => {
                  window.removeEventListener('mousemove', move)
                  window.removeEventListener('mouseup', up)
                }
                window.addEventListener('mousemove', move)
                window.addEventListener('mouseup', up)
              }}
            />
            <Form.Label htmlFor="photo-zoom" className="mt-3 d-block">
              Zoom
            </Form.Label>
            <Form.Range
              id="photo-zoom"
              min={1}
              max={3}
              step={0.05}
              value={zoom}
              onChange={(e) => setZoom(Number(e.target.value))}
            />
          </>
        )}
      </Modal.Body>
      <Modal.Footer>
        <Button variant="link" onClick={() => { reset(); onClose() }}>
          Cancel
        </Button>
        <Button
          variant="primary"
          onClick={save}
          disabled={!image || saving}
          data-testid="save-photo"
        >
          {saving ? 'Saving…' : 'Save photo'}
        </Button>
      </Modal.Footer>
    </Modal>
  )
}
