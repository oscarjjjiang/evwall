import { ButtonLink, EmptyState } from '../components/ui'

export default function NotFound() {
  return (
    <EmptyState title="Page not found" action={<ButtonLink to="/">Go to my tasks</ButtonLink>}>
      That link doesn’t point to anything here. It may have been deleted or mistyped.
    </EmptyState>
  )
}
