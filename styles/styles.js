// Estilos para la aplicación (texto en español / estilos neutrales)
import { StyleSheet } from 'react-native';

export default StyleSheet.create({
	container: {
		flex: 1,
		backgroundColor: '#f2f5f7',
	},
	header: {
		paddingTop: 48,
		paddingBottom: 12,
		paddingHorizontal: 16,
		backgroundColor: '#4f6d7a',
	},
	headerTitle: {
		color: '#fff',
		fontSize: 20,
		fontWeight: '600',
	},
	searchRow: {
		flexDirection: 'row',
		alignItems: 'center',
		marginTop: 8,
	},
	searchInput: {
		flex: 1,
		backgroundColor: '#fff',
		padding: 8,
		borderRadius: 8,
		marginRight: 8,
	},
	list: {
		paddingHorizontal: 8,
		paddingVertical: 12,
	},
	card: {
		backgroundColor: '#fff',
		borderRadius: 8,
		padding: 12,
		marginVertical: 6,
		elevation: 1,
	},
	title: {
		fontSize: 16,
		fontWeight: '700',
		color: '#243b4a',
	},
	meta: {
		fontSize: 12,
		color: '#6b7a80',
		marginTop: 4,
	},
	snippet: {
		marginTop: 8,
		color: '#333',
	},
	footer: {
		padding: 12,
		alignItems: 'center',
	},
	button: {
		backgroundColor: '#3b82f6',
		paddingHorizontal: 12,
		paddingVertical: 8,
		borderRadius: 6,
	},
	buttonText: {
		color: '#fff',
		fontWeight: '600',
	},
	detailContainer: {
		flex: 1,
		padding: 16,
		backgroundColor: '#fff',
	},
	detailTitle: {
		fontSize: 20,
		fontWeight: '800',
		color: '#243b4a',
	},
	detailBody: {
		marginTop: 12,
		lineHeight: 20,
		color: '#333',
	},
	input: {
		backgroundColor: '#fff',
		padding: 10,
		borderRadius: 8,
		borderWidth: 1,
		borderColor: '#e2e8f0',
		marginVertical: 8,
	},
	row: {
		flexDirection: 'row',
		alignItems: 'center',
		justifyContent: 'space-between',
	},
	smallText: {
		fontSize: 12,
		color: '#6b7a80',
	},
	statusBadge: {
		paddingHorizontal: 8,
		paddingVertical: 4,
		borderRadius: 12,
		backgroundColor: '#e6eef8',
	},
	statusBadgeText: {
		color: '#1e3a8a',
		fontSize: 12,
	},
});
