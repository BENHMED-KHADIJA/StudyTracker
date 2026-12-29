import { useState } from 'react'
import { syllabusItems } from '../../../utils/syllabusUtils.js'

export default function SyllabusEditor({ course, onUpdate }) {
  const [editing, setEditing] = useState(false)
  const items = syllabusItems(course.syllabus) // it will return an array

  const updateItem = (indexToUpdate, newValue) => { // each element of the array has an index 
    const updated = items.map((item, index) =>
      index === indexToUpdate ? newValue : item
    )
    onUpdate(course.id, 'syllabus', updated)
  }

  const removeItem = (indexToRemove) => {
    const updated = items.filter((_, index) => index !== indexToRemove)
    onUpdate(course.id, 'syllabus', updated)
  }

  const addItem = () => {
    onUpdate(course.id, 'syllabus', [...items, ''])
  }

  return (
    <section className="syllabus-field">
      <div className="syllabus-heading">
        <span>Syllabus</span>
        <button
          type="button"
          className="edit-btn"
          onClick={() => setEditing(!editing)}
        >
          {editing ? 'Done' : 'Edit'}
        </button>
      </div>

      {editing ? (
        <>
          <div className="syllabus-list">
            {items.map((item, index) => (
              <div className="syllabus-item" key={`${course.id}-${index}`}>
                <span>•</span>
                <input
                  value={item}
                  onChange={(e) => updateItem(index, e.target.value)}
                />
                <button
                  type="button"
                  onClick={() => removeItem(index)}
                  aria-label="Remove syllabus point"
                >
                  ×
                </button>
              </div>
            ))}
          </div>

          <button type="button" className="add-syllabus" onClick={addItem}>
            + Add syllabus point
          </button>
        </>
      ) : (
        <ul className="syllabus-bullets">
          {items.map((item, index) => (
            <li key={`${course.id}-${index}`}>{item}</li>
          ))}
        </ul>
      )}
    </section>
  )
}
